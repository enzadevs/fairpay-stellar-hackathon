//! FairPay: a subscription that pays the app only for the months its subscriber opened it.
//!
//! The money for each month waits in this contract. `open`, signed by the subscriber, pays the app
//! for the current month. A month that ends unopened can only go back to the subscriber.
//! There is no admin, no fee and no way to upgrade: nobody can change these rules.
#![no_std]
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token::TokenClient,
    xdr::{FromXdr, ToXdr}, Address, Bytes, Env, IntoVal, MuxedAddress, String, Val, Vec,
};

/// Most months that can be waiting at once.
pub const MAX_AHEAD: u32 = 12;
/// Most months one subscription remembers (10 years of 30-day months).
pub const MAX_HISTORY: u32 = 120;
/// Shortest and longest "month", in seconds. Half a minute is for the live demo.
pub const MIN_PERIOD: u64 = 30;
pub const MAX_PERIOD: u64 = 31 * 24 * 60 * 60;
/// Prices go from $1 to $500, with 7 decimals.
pub const MIN_PRICE: i128 = 1_0000000;
pub const MAX_PRICE: i128 = 500_0000000;
/// Most apps per owner, and most subscriptions per person.
pub const MAX_LIST: u32 = 100;
const PAGE: u32 = 50;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    BadPrice = 1,
    BadPeriod = 2,
    BadText = 3,
    BadMonths = 4,
    NoPlan = 5,
    NoSubscription = 6,
    /// No month is running now, so there is nothing to open.
    NoMonthNow = 7,
    AlreadyOpened = 8,
    NothingToReturn = 9,
    ListFull = 10,
    OwnApp = 11,
}

/// An app and its price. It never changes, so nobody's price can go up later.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Plan {
    pub owner: Address,
    pub name: String,
    /// Where subscribers go to use the app.
    pub url: String,
    pub price: i128,
    /// Length of one month in seconds.
    pub period: u64,
    /// How many people ever subscribed.
    pub subscribers: u32,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum Status {
    Locked,
    /// The app was paid.
    Opened,
    /// The money went back to the subscriber.
    Returned,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Month {
    pub start: u64,
    pub status: Status,
    /// When it was opened or returned, 0 while locked. A month always takes the same space, because a payment
    /// reserves its space beforehand and would fail if a return made the list longer in between.
    pub at: u64,
}

#[contracttype]
enum Key {
    Token,
    Plans,
    Plan(u32),
    /// (plan, subscriber) -> months
    Sub(u32, Address),
    /// (plan, n) -> the n-th subscriber
    Subscriber(u32, u32),
    /// owner -> plans they made
    Owned(Address),
    /// subscriber -> plans they subscribed to
    Joined(Address),
}

#[contractevent]
pub struct Subscribed {
    #[topic]
    pub plan: u32,
    #[topic]
    pub customer: Address,
    pub months: u32,
}

#[contractevent]
pub struct Opened {
    #[topic]
    pub plan: u32,
    #[topic]
    pub customer: Address,
    pub month: u64,
    pub amount: i128,
}

#[contractevent]
pub struct Returned {
    #[topic]
    pub plan: u32,
    #[topic]
    pub customer: Address,
    pub months: u32,
    pub amount: i128,
}

#[contract]
pub struct FairPay;

#[contractimpl]
impl FairPay {
    /// `token` is the only dollar this contract accepts.
    pub fn __constructor(e: Env, token: Address) {
        e.storage().instance().set(&Key::Token, &token);
        e.storage().instance().set(&Key::Plans, &0u32);
        keep_alive(&e);
    }

    /// Adds an app and returns its number.
    pub fn create_plan(
        e: Env,
        owner: Address,
        name: String,
        url: String,
        price: i128,
        period: u64,
    ) -> Result<u32, Error> {
        owner.require_auth();
        if !(MIN_PRICE..=MAX_PRICE).contains(&price) {
            return Err(Error::BadPrice);
        }
        if !(MIN_PERIOD..=MAX_PERIOD).contains(&period) {
            return Err(Error::BadPeriod);
        }
        if !(1..=60).contains(&name.len()) || !(1..=200).contains(&url.len()) {
            return Err(Error::BadText);
        }
        let id: u32 = e.storage().instance().get::<_, u32>(&Key::Plans).unwrap() + 1;
        e.storage().instance().set(&Key::Plans, &id);
        remember(&e, &Key::Owned(owner.clone()), id)?;
        save(&e, &Key::Plan(id), &Plan { owner, name, url, price, period, subscribers: 0 });
        Ok(id)
    }

    /// Locks the price of `months` months. They start now, or after the months already waiting.
    pub fn subscribe(e: Env, customer: Address, plan: u32, months: u32) -> Result<(), Error> {
        customer.require_auth();
        if !(1..=MAX_AHEAD).contains(&months) {
            return Err(Error::BadMonths);
        }
        let mut p = get_plan(&e, plan)?;
        if p.owner == customer {
            return Err(Error::OwnApp);
        }
        let now = e.ledger().timestamp();
        let key = Key::Sub(plan, customer.clone());
        let mut list: Vec<Month> = match load(&e, &key) {
            Some(list) => list,
            None => {
                remember(&e, &Key::Joined(customer.clone()), plan)?;
                save(&e, &Key::Subscriber(plan, p.subscribers), &customer);
                p.subscribers += 1;
                save(&e, &Key::Plan(plan), &p);
                Vec::new(&e)
            }
        };
        // Start after every month that is paid or waiting, so none is charged twice. Returned months don't count.
        let taken = list.iter().filter(|m| m.status != Status::Returned);
        let next = taken.map(|m| m.start + p.period).fold(now, u64::max);
        let waiting = list.iter().filter(|m| m.status == Status::Locked && m.start + p.period > now).count() as u32;
        if waiting + months > MAX_AHEAD || list.len() + months > MAX_HISTORY {
            return Err(Error::BadMonths);
        }
        for i in 0..months {
            list.push_back(Month { start: next + p.period * i as u64, status: Status::Locked, at: 0 });
        }
        save(&e, &key, &list);
        token(&e).transfer(&customer, e.current_contract_address(), &(p.price * months as i128));
        Subscribed { plan, customer, months }.publish(&e);
        Ok(())
    }

    /// The subscriber opens the app: the month that started at `month` is paid to it. Returns when it ends.
    /// Naming the month means a slow payment can never pay for the next one.
    pub fn open(e: Env, customer: Address, plan: u32, month: u64) -> Result<u64, Error> {
        customer.require_auth();
        let p = get_plan(&e, plan)?;
        let key = Key::Sub(plan, customer.clone());
        let mut list: Vec<Month> = load(&e, &key).ok_or(Error::NoSubscription)?;
        let now = e.ledger().timestamp();
        if now < month || now >= month.saturating_add(p.period) {
            return Err(Error::NoMonthNow);
        }
        let paid_for = |m: &Month| m.start == month && m.status != Status::Returned;
        let i = list.iter().position(|m| paid_for(&m)).ok_or(Error::NoMonthNow)? as u32;
        let mut m = list.get_unchecked(i);
        if m.status != Status::Locked {
            return Err(Error::AlreadyOpened);
        }
        m.status = Status::Opened;
        m.at = now;
        list.set(i, m);
        save(&e, &key, &list);
        token(&e).transfer(&e.current_contract_address(), numbered(&e, &p.owner, plan), &p.price);
        Opened { plan, customer, month, amount: p.price }.publish(&e);
        Ok(month + p.period)
    }

    /// Sends the money of every ended, unopened month back to its subscriber.
    /// Anyone can call it, because the money can only go to the subscriber.
    pub fn give_back(e: Env, customer: Address, plan: u32) -> Result<i128, Error> {
        let now = e.ledger().timestamp();
        refund(&e, customer, plan, |m, period| m.start + period <= now)
    }

    /// The subscriber stops: every unopened month comes back at once, the current one included.
    pub fn cancel(e: Env, customer: Address, plan: u32) -> Result<i128, Error> {
        customer.require_auth();
        refund(&e, customer, plan, |_, _| true)
    }

    pub fn token(e: Env) -> Address {
        e.storage().instance().get(&Key::Token).unwrap()
    }

    /// How many apps there are. They are numbered from 1.
    pub fn plans(e: Env) -> u32 {
        e.storage().instance().get(&Key::Plans).unwrap()
    }

    pub fn plan(e: Env, plan: u32) -> Option<Plan> {
        e.storage().persistent().get(&Key::Plan(plan))
    }

    pub fn months(e: Env, customer: Address, plan: u32) -> Vec<Month> {
        load(&e, &Key::Sub(plan, customer)).unwrap_or(Vec::new(&e))
    }

    /// Numbers of the apps this person added.
    pub fn owned(e: Env, owner: Address) -> Vec<u32> {
        load(&e, &Key::Owned(owner)).unwrap_or(Vec::new(&e))
    }

    /// Numbers of the apps this person subscribed to.
    pub fn joined(e: Env, customer: Address) -> Vec<u32> {
        load(&e, &Key::Joined(customer)).unwrap_or(Vec::new(&e))
    }

    /// Up to 50 subscribers of an app with their months, in the order they joined.
    pub fn subscribers(e: Env, plan: u32, from: u32) -> Vec<(Address, Vec<Month>)> {
        let mut out = Vec::new(&e);
        let count = Self::plan(e.clone(), plan).map_or(0, |p| p.subscribers);
        for i in from..count.min(from.saturating_add(PAGE)) {
            let who: Address = load(&e, &Key::Subscriber(plan, i)).unwrap();
            let months = Self::months(e.clone(), who.clone(), plan);
            out.push_back((who, months));
        }
        out
    }
}

fn refund(e: &Env, customer: Address, plan: u32, due: impl Fn(&Month, u64) -> bool) -> Result<i128, Error> {
    let p = get_plan(e, plan)?;
    let key = Key::Sub(plan, customer.clone());
    let list: Vec<Month> = load(e, &key).ok_or(Error::NoSubscription)?;
    let (mut out, mut months) = (Vec::new(e), 0u32);
    for mut m in list.iter() {
        if m.status == Status::Locked && due(&m, p.period) {
            m.status = Status::Returned;
            m.at = e.ledger().timestamp();
            months += 1;
        }
        out.push_back(m);
    }
    if months == 0 {
        return Err(Error::NothingToReturn);
    }
    save(e, &key, &out);
    let amount = p.price * months as i128;
    token(e).transfer(&e.current_contract_address(), &customer, &amount);
    Returned { plan, customer, months, amount }.publish(e);
    Ok(amount)
}

/// The owner's address with the app's number in it (a muxed address, for contracts new in Protocol 30).
/// The dollar transfer then says which app it paid, so an owner of several apps can tell payments apart.
/// The kit has no function that adds the number, so this writes the address in Stellar's own byte format:
/// value type (4 bytes), address type (4), number (8), key (32).
fn numbered(e: &Env, owner: &Address, plan: u32) -> MuxedAddress {
    let plain = owner.to_xdr(e);
    // 0 is an account and 1 a contract; with a number they are 2 and 5.
    let kind = if plain.get_unchecked(7) == 0 { 2 } else { 5 };
    let mut out = plain.slice(0..7);
    out.push_back(kind);
    out.append(&Bytes::from_array(e, &(plan as u64).to_be_bytes()));
    out.append(&plain.slice(plain.len() - 32..));
    MuxedAddress::from_xdr(e, &out).unwrap()
}

fn token(e: &Env) -> TokenClient<'_> {
    keep_alive(e);
    TokenClient::new(e, &e.storage().instance().get(&Key::Token).unwrap())
}

/// Keeps this contract and its code stored. The first, expensive payment happens at deployment.
fn keep_alive(e: &Env) {
    let max = e.storage().max_ttl();
    e.storage().instance().extend_ttl(max / 2, max);
}

fn get_plan(e: &Env, id: u32) -> Result<Plan, Error> {
    load(e, &Key::Plan(id)).ok_or(Error::NoPlan)
}

fn load<T: soroban_sdk::TryFromVal<Env, Val>>(e: &Env, key: &Key) -> Option<T> {
    e.storage().persistent().get(key)
}

/// Saves and keeps the entry alive as long as the network allows.
fn save<T: IntoVal<Env, Val>>(e: &Env, key: &Key, value: &T) {
    let max = e.storage().max_ttl();
    e.storage().persistent().set(key, value);
    e.storage().persistent().extend_ttl(key, max / 2, max);
}

fn remember(e: &Env, key: &Key, plan: u32) -> Result<(), Error> {
    let mut list: Vec<u32> = load(e, key).unwrap_or(Vec::new(e));
    if list.len() >= MAX_LIST {
        return Err(Error::ListFull);
    }
    list.push_back(plan);
    save(e, key, &list);
    Ok(())
}

#[cfg(test)]
mod test;
