# Discount codes at checkout

Marketing wants to run promotions using discount codes.

- Codes give either a percentage or a fixed amount off the order
- Codes can have an expiry date and a usage limit
- Customers can use more than one code on an order
- Refunded orders should give the customer their money back

## Decisions

- **Code lapses before payment:** If a code on the order is no longer valid at payment, the code is removed and no money is taken until the customer pays again at the updated total.
- **Combining percentage and fixed codes:** Percentage codes are always applied before fixed amount codes, whatever sequence the customer entered them in.
- **Refunds give back code uses:** Once a discount code has been used on a paid order, that use must keep counting towards the limit even if the order is later refunded.
- **Usage limit shared by everyone:** A code's usage limit must be a single total shared by all customers.
- **Repeat use by the same customer:** A customer must be able to use each code on only one paid order, even if the code is still valid for others.
- **How percentage codes add up:** When several percentage codes are on an order, each must be calculated on the full original price and the discounts added together.
- **Lapsed codes on unpaid orders:** An unpaid order stops showing and counting a discount as soon as its code expires, so the total always reflects only valid codes.
- **Codes that add no saving:** A code is refused if adding it would not lower the order's total any further.
- **New code makes earlier one pointless:** A valid code that lowers the total is accepted even if it leaves a code already on the order with nothing useful to add.
- **When a code use is counted:** A code use must count towards the limit only when the order is paid, so entering a code on an unpaid order reserves nothing.
- **Creating already expired codes:** A new code is refused if its expiry date is not in the future.
- **How codes appear on orders:** Orders show each code with the same capital and small letters marketing used when creating it.
