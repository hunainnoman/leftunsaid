# Let customers cancel their subscription

Customers pay monthly for a plan. Add a way for them to cancel their subscription themselves, without contacting support.

- A customer can cancel at any time
- After cancelling they should not be charged again
- If they change their mind they can resubscribe

## Decisions

- **Returning on a different plan early:** A customer who has cancelled can resubscribe to any plan at any time, even while their already paid month is still running.
- **When the new plan starts:** The new plan starts straight away with a full month's charge and a new billing date, and the customer is refunded for the unused part of the old plan's month.
- **Access after cancelling:** A customer who cancels must lose access to their plan the moment they cancel.
- **Refund for the unused month:** Cancelling must immediately refund the customer for the unused share of the month already paid for.
- **Resubscribing before paid month ends:** Resubscribing to the same plan before the paid month ends must charge the full monthly price immediately and start a new billing month from that day.
- **Changing plans without cancelling first:** A customer whose subscription is active must be able to choose a different plan, which starts and is charged from their next billing date.
