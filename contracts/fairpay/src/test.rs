extern crate std;
use super::*;
use soroban_sdk::{
    testutils::{Address as _, Events, Ledger, MockAuth, MockAuthInvoke, MuxedAddress as _},
    token::StellarAssetClient,
};

const DAY: u64 = 24 * 60 * 60;
const MONTH: u64 = 30 * DAY;
const PRICE: i128 = 10_0000000;
const START: u64 = 1_800_000_000;

struct World<'a> {
    e: Env,
    pay: FairPayClient<'a>,
    cash: TokenClient<'a>,
    owner: Address,
    me: Address,
    plan: u32,
}

/// One app at $10 a month and one customer with $100.
fn world<'a>() -> World<'a> {
    let e = Env::default();
    e.mock_all_auths();
    e.ledger().set_timestamp(START);
    let sac = e.register_stellar_asset_contract_v2(Address::generate(&e)).address();
    let pay = FairPayClient::new(&e, &e.register(FairPay, (sac.clone(),)));
    let (owner, me) = (Address::generate(&e), Address::generate(&e));
    StellarAssetClient::new(&e, &sac).mint(&me, &(PRICE * 10));
    let plan = pay.create_plan(&owner, &text(&e, "Backup Box"), &text(&e, "https://backupbox.example"), &PRICE, &MONTH);
    World { cash: TokenClient::new(&e, &sac), e, pay, owner, me, plan }
}

fn text(e: &Env, s: &str) -> String {
    String::from_str(e, s)
}

impl World<'_> {
    fn at(&self, seconds: u64) {
        self.e.ledger().set_timestamp(START + seconds);
    }
    /// The start of the month that is running, or now when there is none.
    fn month(&self, who: &Address) -> u64 {
        let now = self.e.ledger().timestamp();
        let mut found = now;
        for m in self.pay.months(who, &self.plan).iter() {
            if m.start <= now && now < m.start + MONTH && m.status != Status::Returned {
                found = m.start;
            }
        }
        found
    }
    fn open(&self) -> u64 {
        self.pay.open(&self.me, &self.plan, &self.month(&self.me))
    }
    fn try_open(&self) -> Result<u64, Option<Error>> {
        match self.pay.try_open(&self.me, &self.plan, &self.month(&self.me)) {
            Ok(end) => Ok(end.unwrap()),
            Err(e) => Err(e.ok()),
        }
    }
    /// (customer, app, contract) in whole dollars
    fn money(&self) -> (i128, i128, i128) {
        let b = |a: &Address| self.cash.balance(a) / 1_0000000;
        (b(&self.me), b(&self.owner), b(&self.pay.address))
    }
}

#[test]
fn opened_months_pay_the_app_and_the_rest_come_back() {
    let w = world();
    w.pay.subscribe(&w.me, &w.plan, &3);
    assert_eq!(w.money(), (70, 0, 30));
    assert_eq!(w.open(), START + MONTH);
    assert_eq!(w.money(), (70, 10, 20));
    // The second month is never opened.
    w.at(2 * MONTH);
    assert_eq!(w.pay.give_back(&w.me, &w.plan), PRICE);
    assert_eq!(w.money(), (80, 10, 10));
    w.open();
    assert_eq!(w.money(), (80, 20, 0));
    let s = w.pay.months(&w.me, &w.plan);
    assert_eq!((s.get_unchecked(0).status, s.get_unchecked(0).at), (Status::Opened, START));
    assert_eq!((s.get_unchecked(1).status, s.get_unchecked(1).at), (Status::Returned, START + 2 * MONTH));
    assert_eq!((s.get_unchecked(2).status, s.get_unchecked(2).at), (Status::Opened, START + 2 * MONTH));
}

#[test]
fn a_month_pays_once_and_only_while_it_runs() {
    let w = world();
    w.pay.subscribe(&w.me, &w.plan, &1);
    w.at(MONTH - 1);
    w.open();
    assert_eq!(w.try_open(), Err(Some(Error::AlreadyOpened)));
    assert_eq!(w.pay.try_give_back(&w.me, &w.plan), Err(Ok(Error::NothingToReturn)));
    w.at(MONTH);
    assert_eq!(w.try_open(), Err(Some(Error::NoMonthNow)));
    assert_eq!(w.money(), (90, 10, 0));
}

#[test]
fn an_ended_month_cannot_be_opened_and_returns_once() {
    let w = world();
    w.pay.subscribe(&w.me, &w.plan, &1);
    w.at(MONTH - 1);
    assert_eq!(w.pay.try_give_back(&w.me, &w.plan), Err(Ok(Error::NothingToReturn)));
    w.at(MONTH);
    assert_eq!(w.try_open(), Err(Some(Error::NoMonthNow)));
    w.pay.give_back(&w.me, &w.plan);
    assert_eq!(w.pay.try_give_back(&w.me, &w.plan), Err(Ok(Error::NothingToReturn)));
    assert_eq!(w.money(), (100, 0, 0));
}

#[test]
fn cancel_returns_every_unopened_month() {
    let w = world();
    w.pay.subscribe(&w.me, &w.plan, &4);
    w.open();
    assert_eq!(w.pay.cancel(&w.me, &w.plan), 3 * PRICE);
    assert_eq!(w.money(), (90, 10, 0));
    assert_eq!(w.pay.try_cancel(&w.me, &w.plan), Err(Ok(Error::NothingToReturn)));
    // The paid month still runs, and later months are gone.
    assert_eq!(w.try_open(), Err(Some(Error::AlreadyOpened)));
    w.at(MONTH);
    assert_eq!(w.try_open(), Err(Some(Error::NoMonthNow)));
}

#[test]
fn subscribing_again_continues_or_starts_now() {
    let w = world();
    w.pay.subscribe(&w.me, &w.plan, &1);
    w.at(DAY);
    w.pay.subscribe(&w.me, &w.plan, &1);
    assert_eq!(w.pay.months(&w.me, &w.plan).get_unchecked(1).start, START + MONTH);
    // Cancelled, so the next month starts at once and can be opened.
    w.pay.cancel(&w.me, &w.plan);
    w.pay.subscribe(&w.me, &w.plan, &1);
    w.open();
    // After a long break it starts at the new date.
    w.at(10 * MONTH);
    w.pay.subscribe(&w.me, &w.plan, &1);
    assert_eq!(w.pay.months(&w.me, &w.plan).last_unchecked().start, START + 10 * MONTH);
    assert_eq!(w.pay.joined(&w.me).len(), 1);
    assert_eq!(w.pay.plan(&w.plan).unwrap().subscribers, 1);
}

#[test]
fn resubscribing_after_an_opened_month_never_charges_it_twice() {
    let w = world();
    w.pay.subscribe(&w.me, &w.plan, &2);
    w.open();
    w.pay.cancel(&w.me, &w.plan);
    w.at(DAY);
    w.pay.subscribe(&w.me, &w.plan, &1);
    // The opened month is still running, so the new one has to wait for it.
    assert_eq!(w.pay.months(&w.me, &w.plan).last_unchecked().start, START + MONTH);
    assert_eq!(w.try_open(), Err(Some(Error::AlreadyOpened)));
}

#[test]
fn a_late_payment_never_opens_the_next_month() {
    let w = world();
    w.pay.subscribe(&w.me, &w.plan, &2);
    w.at(MONTH + 1);
    // Signed for the first month, but it arrives in the second one. Neither can a month be opened early.
    assert_eq!(w.pay.try_open(&w.me, &w.plan, &START), Err(Ok(Error::NoMonthNow)));
    assert_eq!(w.pay.try_open(&w.me, &w.plan, &u64::MAX), Err(Ok(Error::NoMonthNow)));
    w.at(0);
    assert_eq!(w.pay.try_open(&w.me, &w.plan, &(START + MONTH)), Err(Ok(Error::NoMonthNow)));
    assert_eq!(w.money(), (80, 0, 20));
    assert_eq!(w.pay.plans(), 1);
}

#[test]
fn limits_hold() {
    let w = world();
    for months in [0, MAX_AHEAD + 1, u32::MAX] {
        assert_eq!(w.pay.try_subscribe(&w.me, &w.plan, &months), Err(Ok(Error::BadMonths)));
    }
    w.pay.subscribe(&w.me, &w.plan, &10);
    assert_eq!(w.pay.try_subscribe(&w.me, &w.plan, &3), Err(Ok(Error::BadMonths)));
    assert_eq!(w.pay.try_subscribe(&w.me, &99, &1), Err(Ok(Error::NoPlan)));
    assert_eq!(w.pay.try_subscribe(&w.owner, &w.plan, &1), Err(Ok(Error::OwnApp)));
    let (name, url) = (text(&w.e, "App"), text(&w.e, "https://a.example"));
    let add = |name: &String, price: i128, period: u64| w.pay.try_create_plan(&w.owner, name, &url, &price, &period);
    assert_eq!(add(&name, MIN_PRICE - 1, MONTH), Err(Ok(Error::BadPrice)));
    assert_eq!(add(&name, MAX_PRICE + 1, MONTH), Err(Ok(Error::BadPrice)));
    assert_eq!(add(&name, PRICE, MIN_PERIOD - 1), Err(Ok(Error::BadPeriod)));
    assert_eq!(add(&name, PRICE, MAX_PERIOD + 1), Err(Ok(Error::BadPeriod)));
    assert_eq!(add(&text(&w.e, ""), PRICE, MONTH), Err(Ok(Error::BadText)));
}

#[test]
fn without_money_nothing_is_saved() {
    let w = world();
    let poor = Address::generate(&w.e);
    assert!(w.pay.try_subscribe(&poor, &w.plan, &1).is_err());
    assert_eq!(w.pay.joined(&poor).len(), 0);
    assert_eq!(w.pay.plan(&w.plan).unwrap().subscribers, 0);
}

#[test]
fn only_the_customer_can_subscribe_open_or_cancel() {
    let w = world();
    w.pay.subscribe(&w.me, &w.plan, &2);
    w.e.set_auths(&[]);
    assert!(w.try_open().is_err());
    assert!(w.pay.try_cancel(&w.me, &w.plan).is_err());
    assert!(w.pay.try_subscribe(&w.me, &w.plan, &1).is_err());
    // The app itself signing changes nothing.
    let args = (&w.me, w.plan, START).into_val(&w.e);
    let invoke = MockAuthInvoke { contract: &w.pay.address, fn_name: "open", args, sub_invokes: &[] };
    let app = [MockAuth { address: &w.owner, invoke: &invoke }];
    assert!(w.pay.mock_auths(&app).try_open(&w.me, &w.plan, &START).is_err());
    assert_eq!(w.money(), (80, 0, 20));
    // Anyone may return an ended month, and the money still goes to the customer.
    w.at(MONTH);
    w.e.set_auths(&[]);
    w.pay.give_back(&w.me, &w.plan);
    assert_eq!(w.money(), (90, 0, 10));
}

#[test]
fn lists_people_in_pages_and_keeps_their_money_apart() {
    let w = world();
    let you = Address::generate(&w.e);
    StellarAssetClient::new(&w.e, &w.cash.address).mint(&you, &(PRICE * 2));
    w.pay.subscribe(&w.me, &w.plan, &1);
    w.pay.subscribe(&you, &w.plan, &2);
    w.pay.open(&you, &w.plan, &START);
    w.at(MONTH);
    w.pay.give_back(&w.me, &w.plan);
    assert_eq!(w.money(), (100, 10, 10));
    let all = w.pay.subscribers(&w.plan, &0);
    assert_eq!(all.len(), 2);
    assert_eq!(all.get_unchecked(1).0, you);
    assert_eq!(w.pay.subscribers(&w.plan, &1).len(), 1);
    assert_eq!(w.pay.subscribers(&w.plan, &u32::MAX).len(), 0);
    assert_eq!(w.pay.owned(&w.owner).len(), 1);
}

#[test]
fn the_payment_names_the_app_it_is_for() {
    let w = world();
    let key = "GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ";
    for owner in [w.owner.clone(), Address::from_str(&w.e, key)] {
        let to = numbered(&w.e, &owner, 7);
        assert_eq!(to, MuxedAddress::new(owner.clone(), 7));
        assert_eq!((to.address(), to.id()), (owner, Some(7)));
    }
    w.pay.subscribe(&w.me, &w.plan, &1);
    w.open();
    let paid = w.e.events().all().filter_by_contract(&w.cash.address);
    let text = std::format!("{:?}", paid.events());
    assert!(text.contains("to_muxed_id") && text.contains(&std::format!("U64({})", w.plan)), "{text}");
}

#[test]
fn a_month_takes_the_same_space_whatever_happens_to_it() {
    let w = world();
    let size = || w.pay.months(&w.me, &w.plan).to_xdr(&w.e).len();
    w.pay.subscribe(&w.me, &w.plan, &3);
    let locked = size();
    w.open();
    assert_eq!(size(), locked);
    w.at(2 * MONTH);
    w.pay.give_back(&w.me, &w.plan);
    assert_eq!(size(), locked);
}
