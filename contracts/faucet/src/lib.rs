//! Gives out test dollars. It is the admin of the test dollar, so nobody holds a key that can mint.
#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, token::StellarAssetClient, Address, Env};

/// $100, with the 7 decimals every Stellar asset has.
pub const FULL: i128 = 100_0000000;

#[contracttype]
enum Key {
    Token,
}

#[contract]
pub struct Faucet;

#[contractimpl]
impl Faucet {
    pub fn __constructor(e: Env, token: Address) {
        e.storage().instance().set(&Key::Token, &token);
        keep_alive(&e);
    }

    /// Tops `to` up to $100 and returns how much was added. Anyone can call it: the money is not real.
    pub fn claim(e: Env, to: Address) -> i128 {
        keep_alive(&e);
        let token: Address = e.storage().instance().get(&Key::Token).unwrap();
        let token = StellarAssetClient::new(&e, &token);
        let missing = (FULL - token.balance(&to)).max(0);
        if missing > 0 {
            token.mint(&to, &missing);
        }
        missing
    }
}

/// Keeps this contract and its code stored. The first, expensive payment happens at deployment.
fn keep_alive(e: &Env) {
    let max = e.storage().max_ttl();
    e.storage().instance().extend_ttl(max / 2, max);
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::testutils::Address as _;

    #[test]
    fn tops_up_to_100_dollars_and_no_further() {
        let e = Env::default();
        let sac = e.register_stellar_asset_contract_v2(Address::generate(&e));
        let faucet = e.register(Faucet, (sac.address(),));
        let token = StellarAssetClient::new(&e, &sac.address());
        token.mock_all_auths().set_admin(&faucet);
        e.set_auths(&[]);
        let (me, faucet) = (Address::generate(&e), FaucetClient::new(&e, &faucet));
        assert_eq!(faucet.claim(&me), FULL);
        assert_eq!(faucet.claim(&me), 0);
        assert_eq!(token.balance(&me), FULL);
    }
}
