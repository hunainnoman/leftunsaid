# Meeting room booking

Staff should be able to book meeting rooms.

- Pick a room, a start time and an end time
- Two bookings for the same room can't overlap
- People can cancel their own bookings
- Rooms that nobody turns up to should be released so others can use them

## Decisions

- **How long before no-show release:** A booking must be released only if nobody has turned up within 30 minutes of its start time.
- **Whose arrival keeps the room:** A booking must be kept only if the person who made it turns up at the room.
- **Maximum length of a booking:** A single booking can last at most 8 hours, and longer requests are refused.
- **Joining a meeting before the next booking:** When someone who booked neither slot arrives during a meeting, their arrival counts only for that meeting, and the next booking is released if nobody turns up for it.
- **Next booker arrives during a no-show:** Someone arriving early for their own booking counts only for that booking, so the current one is still released if nobody turns up for it.
- **How early an arrival counts:** An arrival counts towards a booking if it is recorded no more than 10 minutes before the start time, and anything earlier is refused.
- **Booking from a few minutes ago:** A booking is accepted if its start time passed only a short, agreed number of minutes ago.
- **How far ahead to book:** Staff can book a room no more than one year ahead, and later dates are refused.
- **Turning up without an active booking:** An arrival is refused, with an explanation, when the room has no active booking it could count towards.
- **One person booking several rooms simultaneously:** A staff member must be refused a booking that overlaps another booking they already hold in any room.
- **Arriving exactly at the deadline:** An arrival at the exact moment the waiting time ends still counts, and the booking keeps the room.
- **Cancelling a meeting already under way:** Cancelling a meeting in progress frees the remaining time, while the time already used stays on record as booked.
- **Recording latecomers to a meeting:** Anyone can record their arrival at any point until an attended meeting ends.
- **No-shows for very short bookings:** An unattended booking is released when the waiting time runs out or when the booking ends, whichever comes first.
