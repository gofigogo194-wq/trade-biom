# TRADE BIOM

A Telegram bot that checks tokens for traps before you buy, built for **BNB Smart Chain (BSC)** and [four.meme](https://four.meme) launches.

- Bot: [@TRADE_BIOMBOT](https://t.me/TRADE_BIOMBOT)
- Trap alerts channel: [@tradebiom_traps](https://t.me/tradebiom_traps)
- X: [@tradebiom](https://x.com/tradebiom)

## Technology Stack

- **Blockchain**: BNB Smart Chain (read-only, public RPC)
- **Backend**: Python, SQLite, Telegram Bot API
- **Smart contracts**: none. The bot has no token and no contract of its own

## Supported Networks

- **BNB Smart Chain Mainnet** (Chain ID: 56): main network, including four.meme launch analysis
- Solana, Base and Ethereum: basic token checks

## Contract Addresses

Not applicable. TRADE BIOM does not deploy contracts. It reads public data about tokens that other people have launched.

## Features

- Red, yellow or green verdict for a contract address, with the reasons
- Creator bundle detection: outside wallets that bought in the same block the token was created
- Shows whether the creator or the bundle has already sold
- Honeypot, buy and sell tax, and holder checks
- Works in private chat and in Telegram groups
- English, Chinese and Russian

## Safety

The bot never asks for a wallet connection, a private key or a seed phrase, and it does not trade.
A green verdict is not a guarantee. Not financial advice.

## Source code

This repository describes the project. The bot's source code is not published here.
