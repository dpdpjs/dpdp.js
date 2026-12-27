# Introduction

DPDP.js helps you ask for consent, record the answer and act on a withdrawal. You run all of it yourself.

## The parts

1. The **browser SDK** shows your notice and purposes, and sends the person's choice to your server.
2. The **HTTP handler** finds out who is asking, checks the request and calls the engine.
3. The **consent engine** decides what changed and writes it to the store.
4. The **store** is your database.

## Words used in this documentation

| Word            | Meaning                                                                    |
| --------------- | -------------------------------------------------------------------------- |
| Data Principal  | The person the data is about. The code calls this person the _subject_.    |
| Data Fiduciary  | The organisation that decides why and how data is processed. Probably you. |
| Data Processor  | A company that processes data for you, such as a mailing service.          |
| Purpose         | One reason for processing, such as "Analytics".                            |
| Notice          | The text that tells the person which data you want and why.                |
| Consent Manager | A company registered with the Data Protection Board. DPDP.js is not one.   |

## Consent is not the only basis

Section 4 of the Act allows processing with consent, or for the "legitimate uses" that section 7 lists. Give every purpose a `basis`. The engine records consent only for purposes with `basis: "consent"`, and it refuses the others. That stops you from asking for a consent that means nothing.

The Act has no category called "necessary cookies". If a purpose runs without consent, `basisReference` must say why. Your organisation makes that decision.

## What DPDP.js does not do

- It does not write your notice or decide your purposes.
- It does not verify parents or guardians. See the [regulatory mapping](../regulatory-mapping/index.md) before you process children's data.
- It does not delete personal data in your systems. It tells your code that consent ended.
- It does not find trackers on your site. You mark the scripts to hold back.
