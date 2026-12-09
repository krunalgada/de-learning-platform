"""Make the fictional M12 (Gen AI) data for FreshMart and SwiftShip.

EVERYTHING HERE IS MADE UP: reviews, delivery feedback, catalogue pages, policy
pages, people, phone numbers and email addresses. Phone numbers come from the
range kept for TV drama (07700 900nnn) and every email ends in @example.com.

How to run it (Python 3.10 or newer, nothing to install):

    python generate_gen_ai_data.py                 # writes next to this file
    python generate_gen_ai_data.py --out my_folder # writes somewhere else

The same command always produces exactly the same files (seed 1312). It reads
only freshmart/products.csv and swiftship/depots.csv from beside this file, and
it does not change anything that generate_data.py makes.

It writes SQL scripts that only INSERT rows whose key is not already there, so
running one twice is safe. They create no tables: the lessons do that first.

PLANTED PROBLEMS in each inbox of 420 payloads:
  4 payloads are cut off (not valid JSON), 6 have a rating outside 1-5, and 30
  have a misspelled name (24 close enough to fix, 6 not).
"""

import argparse
import csv
import json
import random
from datetime import datetime, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent
SEED = 1312
ROWS = 420
NOT_JSON, BAD_RATING, NEAR_TYPOS, FAR_TYPOS = 4, 6, 24, 6
EMAILS, PHONES, REFS = 34, 21, 42  # about 8, 5 and 10 percent
RECEIVED_START = datetime(2026, 11, 2, 8, 0, 0)
NAMES = ["ben", "maya", "aisha", "tom", "priya", "liam", "sofia", "omar", "grace", "noah", "ella", "ravi"]

# Plural fruit names only, so "the pears were" reads correctly.
DAMAGE_FRUIT = ["Apples", "Bananas", "Grapes", "Oranges", "Pears", "Strawberries", "Blueberries", "Plums"]

# ---------------------------------------------------------------- FreshMart themes
# Each theme: (ratings, openings, endings). "{item}" is the product in lower case.
FM_DAMAGED_WITH = [
    "The {item} were bruised when I got them home.",
    "Half of my {item} were bruised and I had to throw them out.",
    "My {item} arrived squashed at the bottom of the pack.",
    "A pack of {item} was badly damaged and leaking juice.",
    "Found squashed {item} hiding under the good ones.",
    "The {item} on display looked bruised and tired.",
]
FM_DAMAGED_WITHOUT = [
    "The {item} were soft and brown inside.",
    "My {item} had split skins and sticky patches.",
    "Opened the pack and several {item} had gone mushy.",
    "Those {item} were covered in dark marks by the next morning.",
    "Fruit was mouldy at the bottom of the punnet, such a waste of {item}.",
    "Every one of the {item} had a soggy flat side.",
    "My fruit was split open and oozing before I reached the car.",
]
FM_THEMES = {
    "damaged_produce": ([1, 2, 3], None, [
        "Not happy.", "Please check them before they go out.", "This is the second time this month.",
        "I expected better.", "A shame because they are usually fine.", ""]),
    "empty_shelves": ([1, 2, 3], [
        "Nothing left on the shelves for {item} when I called in.",
        "The shelf for {item} was completely empty.",
        "Could not find any {item} again, totally sold out.",
        "No {item} at all by early evening.",
        "Gaps everywhere in the aisle and zero {item}.",
        "Went in for {item} and came out with none, none in the back either.",
        "Out of stock of {item} for the third visit running.",
    ], ["Very frustrating.", "Please restock earlier.", "I had to go elsewhere.",
        "It is like this every weekend.", ""]),
    "bakery_praise": ([4, 5], [
        "Lovely fresh bread, and the {item} were a treat.",
        "The {item} from the bakery were still warm.",
        "Best {item} in town, crisp outside and soft inside.",
        "The bakery smells wonderful and the {item} taste homemade.",
        "Picked up {item} first thing and they were perfect.",
        "My family loved the {item}, baked just right.",
        "Really good {item}, you can tell they are made that morning.",
    ], ["Will buy again.", "Well done to the bakers.", "Worth the trip.", "Five stars from us.", ""]),
    "long_queues": ([1, 2, 3], [
        "Waited ages to pay for my {item}.",
        "The queue for the tills went right down the aisle.",
        "Only two tills open and a huge line of people.",
        "Stood for twenty minutes just to buy {item}.",
        "Self checkout was broken so everyone was stuck in one line.",
        "Checkout was painfully slow this evening.",
        "Gave up on my basket because the line was not moving.",
    ], ["Open more tills please.", "I was late because of it.", "It happens every lunchtime.",
        "Staff looked rushed.", ""]),
    "price_value": ([2, 3, 4, 5], [
        "The price of {item} has gone up a lot.",
        "Great value on {item} compared with other shops.",
        "I think the price of {item} is too high for the size.",
        "The offer on {item} saved me a fair bit.",
        "Prices for {item} are fair and steady.",
        "Paid more than expected for {item} this week.",
        "Cheap and good, a real bargain on {item}.",
    ], ["Worth knowing.", "I will keep an eye on it.", "My budget is tight.",
        "Compare before you buy.", ""]),
    "helpful_staff": ([4, 5], [
        "Staff went out of their way to find {item} for me.",
        "A kind assistant walked me to the {item}.",
        "The lady on the till packed my {item} carefully and chatted with me.",
        "One of the team checked the stock room for {item} without being asked.",
        "Friendly people who really helped when I dropped my shopping.",
        "A young man carried my bags to the car, so polite.",
        "The manager sorted my problem with a smile.",
    ], ["Thank you.", "Made my day.", "Please pass on my thanks.", "Great service.", ""]),
}

# ---------------------------------------------------------------- SwiftShip themes
SS_DAMAGED_WITH = [
    "My parcel arrived squashed flat on one side.",
    "The box was badly damaged and the contents rattled.",
    "A corner of the parcel was bruised and torn, like it had been thrown.",
    "The item inside was damaged because the box had caved in.",
    "Package squashed under something heavy at the depot.",
    "The carton came damaged and taped up again.",
]
SS_DAMAGED_WITHOUT = [
    "My box turned up soaking wet and soggy.",
    "Parcel was left in the rain and the cardboard had turned to mush.",
    "The package was torn open at one end.",
    "A glass jar inside was smashed to pieces.",
    "Water had got through and ruined the books.",
    "There was a boot print and a hole right through the lid.",
    "The wrapping was ripped and one part was snapped in two.",
]
SS_THEMES = {
    "damaged_parcel": ([1, 2, 3], None, [
        "Not happy.", "Please handle things with more care.", "I want to make a claim.",
        "This was a present.", "I have photos.", ""]),
    "missed_delivery": ([1, 2, 3], [
        "Got a card saying nobody was home, but I was in all day.",
        "The driver never knocked and marked it as missed.",
        "Missed delivery again even though I waited by the door.",
        "No bell, no knock, just a note through the letterbox.",
        "Tracking said attempted but no van came down my street.",
        "I had to collect it myself after a so called failed attempt.",
        "Second try also missed, with no card this time.",
    ], ["Very annoying.", "Please ring the bell.", "I took a day off for this.",
        "Nobody called me.", ""]),
    "late_delivery": ([1, 2, 3], [
        "It came three days after the promised date.",
        "My order is still late with no news.",
        "Delivery was much slower than advertised.",
        "Sat at one depot for nearly a week.",
        "Arrived long after the birthday it was meant for.",
        "The promised day passed and nothing turned up.",
        "Overdue again, I had expected it on Monday.",
    ], ["Very frustrating.", "I paid for faster service.", "Please keep to your dates.",
        "My customer was upset.", ""]),
    "friendly_driver": ([4, 5], [
        "The driver was friendly and carried the box inside.",
        "Lovely courier who waited while I got to the door.",
        "Your driver helped me with the heavy package up the stairs.",
        "Cheerful chap, said good morning and handled it gently.",
        "The woman delivering was so polite and patient.",
        "Driver noticed I was on crutches and brought it right in.",
        "A smile and a careful handover, brilliant.",
    ], ["Thank you.", "Made my day.", "Please pass on my thanks.", "Great service.", ""]),
    "wrong_address": ([1, 2, 3], [
        "It was delivered to the wrong house.",
        "The photo shows a door that is not mine.",
        "My parcel went to a neighbour two streets away.",
        "Driver took it to the old address even after I changed it.",
        "Someone else on a road with a similar name got my order.",
        "Left at flat 12 when I live at flat 21.",
        "The postcode was right but it went next door but three.",
    ], ["Please check the number.", "I had to go looking for it.", "Not acceptable.",
        "Luckily they were honest.", ""]),
    "easy_tracking": ([4, 5], [
        "The tracking page was clear and easy to use.",
        "I could follow the van on the map all morning.",
        "Text updates told me exactly when to expect it.",
        "Booking and tracking took two minutes.",
        "Loved the one hour time slot in the email.",
        "Simple to see where my order was at every step.",
        "The status updates were accurate and quick.",
    ], ["Very handy.", "Will use again.", "No stress at all.", "Nicely done.", ""]),
}

# ---------------------------------------------------------------- pages
FM_PAGES = [
    ("Returns", """\
FreshMart returns policy.
You can bring most items back to any FreshMart store within 28 days of buying them. Bring the item and your till receipt, or show the purchase on your loyalty card account.
Opened items can be returned if they are faulty, spoiled, or not what the label describes. An opened item that is in good condition but simply not wanted cannot be returned, for hygiene reasons.
Fresh food such as fruit, vegetables, dairy and bakery goods should be returned by the use by date, or within 2 days if there is no date. We will replace the item or refund the price you paid.
Unopened household goods can be returned for any reason within the 28 days.
Refunds go back to the way you paid. Card and mobile payments are refunded to the same card or phone. Cash payments are refunded in cash.
If you have no receipt, a store manager may offer an exchange or a FreshMart voucher for the current shelf price.
Batteries and light bulbs that stop working within 28 days are exchanged at the customer desk.
Ask at the customer desk near the entrance. You do not need to fill in a form."""),
    ("Organic range", """\
The FreshMart organic range.
Our organic range covers selected fruit, vegetables, milk, eggs and a few bakery lines. Each organic product carries a green leaf label on the shelf edge and on the pack.
Organic food is grown or reared under rules that limit man made fertilisers and pesticides, and that ask for higher animal welfare standards. Our growers are inspected once a year by an independent body.
Organic fruit and vegetables may look less even than other produce. Marks on the skin, odd shapes and a shorter shelf life are normal. Keep them cool and eat them within a few days.
Not every store carries the full range. Larger stores in city centres usually have the widest choice. If a line is missing, ask at the customer desk and we will tell you which nearby store has it.
Organic items are kept on separate shelves where space allows, and loose organic produce has its own scales labels so it is charged correctly at the till.
We review the range twice a year, in spring and autumn. Customers can suggest a new organic line using the card at the customer desk."""),
    ("Bakery allergens", """\
Allergens in the FreshMart bakery.
An allergen is a food that can cause a harmful reaction in some people. Our bakery uses wheat, rye, barley, eggs, milk, soya, sesame and some tree nuts.
All loaves, rolls, baguettes, bagels and flatbreads contain wheat gluten. Croissants, muffins and scones also contain milk and usually egg. Some muffins contain almonds or walnuts. Bagels and some rolls may be topped with sesame seeds.
All bakery goods are made in one room with shared mixers, trays and ovens. We cannot promise that any item is free from an allergen, even if it is not in the recipe.
Every shelf ticket lists the ingredients, with allergens printed in bold. Packaged items also carry a label on the bag.
If you have a serious allergy, please do not buy loose bakery items. Staff can show you the full ingredient folder kept behind the bakery counter, but they cannot give medical advice.
We do not currently bake a gluten free line in store. Sealed gluten free bread from outside suppliers is sold in the bakery aisle of larger stores."""),
    ("Loyalty card", """\
The FreshMart loyalty card.
The card is free. You can sign up at any customer desk by giving your first name and your city. No bank details are needed.
Show the card, or the code on your phone, before you pay. We record your purchase against the card so you can see your history.
There are three levels. Every new card starts with no tier. Silver is reached after regular shopping over three months, and Gold after regular shopping over six months. Levels are checked once a month.
Silver members get a monthly money off voucher. Gold members get the voucher, plus early notice of seasonal offers and one free hot drink each week.
Vouchers last for 30 days and cannot be swapped for cash. Only one voucher can be used per visit.
If you lose your card, tell the customer desk. We will cancel it and move your history to a new one.
You can close your account at any time. We then delete your personal details and keep only totals that cannot be linked to you."""),
    ("Opening hours", """\
FreshMart opening hours.
Most FreshMart stores are open from 7am to 10pm, Monday to Saturday. On Sunday most stores open from 10am to 4pm. In Scotland, Sunday hours are usually longer, from 8am to 8pm.
Bakery counters start serving at 7am on weekdays. Fresh bread is baked through the morning, and the last bake is normally ready by 2pm.
Customer desks are staffed from 8am to 8pm. Outside those times, ask any member of staff and they will call a manager.
On bank holidays, hours change. Each store posts its holiday times on the door and at the entrance at least two weeks before the date. On Christmas Day all stores are closed.
The first hour on Tuesday and Thursday is a quiet hour in many stores: lights are dimmed a little, music is switched off and tannoy calls are kept to a minimum.
Deliveries to stores happen overnight and early in the morning, so shelves are usually fullest before 11am."""),
    ("Click and collect", """\
Click and collect at FreshMart.
Click and collect is not offered at any FreshMart store. We do not take orders online or by phone, and we do not run a delivery service. FreshMart is a stores only business.
This means there is nothing to book and no collection point. To buy something, please visit a store and pay at a till.
If you cannot find an item, staff can check whether it is expected on the next delivery. They can also tell you which nearby store carries it, but they cannot reserve it for you.
For large or unusual orders, such as bakery trays for a party, speak to the bakery counter at least two days ahead. The team will say whether they can bake extra on the day. You still pay at the till when you collect it from the counter, and no deposit is taken.
If you need help carrying your shopping to your car, ask at the customer desk and a member of staff will help when the store is not too busy.
Any message or website claiming to take FreshMart orders is not from us. Please tell the customer desk if you see one."""),
    ("Fruit ripeness guide", """\
A guide to fruit ripeness.
Fruit keeps changing after it is picked. This guide helps you choose and store it.
Bananas: green ones will ripen over several days at room temperature. Brown speckles mean they are very sweet and best for eating soon or baking. Do not keep them in the fridge before they are ripe.
Pears: press gently near the stalk. If it gives a little, the pear is ready. Pears go soft from the inside, so eat them promptly.
Apples: keep them in the fridge and they stay crisp for weeks.
Grapes, strawberries and blueberries: keep them cold and unwashed until you want to eat them. Check the bottom of the punnet before you buy.
Mango and pineapple: a sweet smell at the base is a good sign. Mango should give slightly when pressed.
Plums and oranges: choose firm, heavy fruit with smooth skin.
Keep bananas and apples away from other fruit if you want it to last, because they give off a gas that speeds ripening.
If fruit you bought is already spoiled when you open it, see the Returns page."""),
    ("Price promise", """\
The FreshMart price promise.
The price on the shelf ticket is the price you should pay. If the till charges more than the shelf showed, tell the till operator or the customer desk. We will refund the difference and correct the ticket.
We check shelf tickets every morning. Prices can change from one day to the next, so a ticket you saw last week may not be current.
Promotions have a start date and an end date printed in small text at the bottom of the ticket. The offer applies only between those two dates, including both.
We do not match the prices of other shops. Instead, we aim to keep everyday items such as milk, bread, potatoes and onions at a steady price.
Offers cannot be combined on the same item unless the ticket says so. A loyalty voucher can be used on a basket that includes offer items.
Where we have made an obvious printing mistake, a manager may refuse the sale at that price, and will remove the ticket straight away.
This promise does not affect your legal rights."""),
    ("Own-brand dairy", """\
FreshMart own-brand dairy.
Our own-brand dairy line includes milk, butter, cheddar, yoghurt, cream, mozzarella, feta, cottage cheese and kefir, in small and large sizes where available.
Milk comes from a group of farms that agree to our welfare standards, including grazing time outdoors in the warmer months. Milk is pasteurised, which means it is heated briefly to kill harmful bacteria.
Keep all chilled dairy at five degrees or colder. Once opened, use milk and cream within three days, and yoghurt and cottage cheese within two days.
Cheddar is matured for at least nine months for a fuller taste. Our feta is made from sheep and goat milk. Kefir is a sour drink made by adding live cultures to milk.
All dairy products contain milk, which is an allergen. Some flavoured yoghurts also contain nuts or gluten, shown in bold on the label.
Own-brand pots and bottles are marked with recycling symbols. Rinse them before you recycle them.
If a dairy item smells or tastes wrong before its date, bring it back with the receipt."""),
    ("Recycling", """\
Recycling at FreshMart.
Larger stores have a recycling point near the car park or just inside the entrance. It takes items that many home collections do not.
You can leave soft plastic such as bread bags, salad bags and crisp packets, as long as they are empty and dry. You can also leave used household batteries and old light bulbs in the labelled boxes.
Please do not leave food waste, glass bottles, paint, gas canisters or electrical goods other than bulbs and batteries.
Carrier bags: bring your own if you can. If you buy one of our reusable bags and it wears out, hand it in at the customer desk and we will swap it for a new one at no cost.
Cardboard from deliveries is flattened and sent for recycling every day. Where a shelf tray can be reused, we use it again before recycling it.
Packaging on own-brand goods carries a label saying whether it can go in your home collection, should come back to a store, or cannot yet be recycled."""),
    ("Store accessibility", """\
Accessibility in FreshMart stores.
Accessibility means that everyone can use a service, whatever their abilities.
All stores have level or ramped entrances with automatic doors. Most have parking bays near the door for blue badge holders, and wheelchair trolleys at the entrance.
At least one till in every store is wider and lower. Card readers can be lifted and handed to you.
Assistance dogs are welcome everywhere in the store. Other pets are not allowed.
If you would like help finding items, reaching high shelves, reading labels or packing, ask at the customer desk. A member of staff will go round with you. Calling ahead is not required, but quieter times are early afternoon on weekdays.
Hearing loops are fitted at customer desks. A hearing loop sends sound straight to a hearing aid.
Many stores hold a quiet hour on Tuesday and Thursday mornings, described on the Opening hours page.
Accessible toilets are available in larger stores. Please tell us if something stops you shopping comfortably."""),
    ("Food donation", """\
Food donation at FreshMart.
We would rather food was eaten than thrown away. Each store works with a local food charity or community kitchen.
Near closing time, staff set aside bakery goods and short dated items that are still safe to eat. A volunteer from the charity collects them the same evening or the next morning.
Chilled food is only donated if it has stayed cold and is still within its use by date. Food past a use by date is never donated. Food past a best before date can sometimes be given, because that date is about quality, not safety.
Customers can help too. A donation basket sits near the exit of most stores. Tins, dried pasta, rice, cereal and long life milk are the most useful things. Please do not leave fresh or home cooked food.
Bruised or oddly shaped fruit and vegetables that cannot be sold are offered to community kitchens for soups and sauces.
If you run a local group and want to take part, leave your details with the store manager, who will reply within two weeks."""),
]

SS_PAGES = [
    ("Claims for damage", """\
SwiftShip claims for damage.
If your parcel arrives damaged, you can make a claim within 14 days of the delivery date.
Keep the box, the packing and the item. Take clear photos of the outside of the parcel, the label and the damaged item. Do not throw anything away until the claim is closed.
Start the claim from your account, or ask the depot that delivered the parcel. You will need your tracking reference, the photos and proof of what the item was worth, such as a receipt.
We reply within 5 working days. A working day is Monday to Friday, not counting bank holidays.
Standard cover pays up to 50 pounds for each parcel. Extra cover must be bought when you book; it cannot be added later.
Claims are refused if the item was on the prohibited list, or if the packing was clearly not strong enough for the contents. See the Packaging page.
Parcels that were left in a safe place that you chose and then got wet are not covered, unless the driver used a different place from the one you named."""),
    ("Missed delivery cards", """\
SwiftShip missed delivery cards.
If nobody answers the door and there is no safe place on your booking, the driver leaves a card. The card shows the date, the time of the visit and your tracking reference.
The driver should ring the bell or knock, and wait a reasonable time, before leaving a card.
After a missed delivery the parcel goes back to the local depot. We try again on the next working day at no cost.
You do not need to do anything for the second try. If you would rather collect, wait until the day after the card was left, then bring the card and a form of photo identification to the depot.
We hold the parcel for 7 days. After that it is sent back to the sender.
If you were at home and nobody knocked, tell us through your account. Drivers record the time and place of each visit, and we check that record.
If you did not receive a card but tracking says one was left, contact the depot the same day."""),
    ("Weight limits", """\
SwiftShip weight and size limits.
The heaviest single parcel we carry is 30 kilograms. Anything heavier must be split into more than one parcel.
The longest side of a parcel must be no more than 120 centimetres. The sum of length, width and height must be no more than 250 centimetres.
Prices go by weight band. A weight band is a range of weights that shares one price. We use the smallest band that is at least as heavy as the parcel. For example, a 4 kilogram parcel is charged in the 5 kilogram band.
Weigh and measure your parcel after it is packed, because the packing counts.
Depot scales are checked every month. If the weight on our scale differs from the weight you booked, we charge the difference to your account and show the reading in your history.
Parcels over 20 kilograms are lifted by two people or with a trolley. Please write Heavy on two sides of the box.
Parcels over the limits are refused at the depot and returned to you."""),
    ("Prohibited items", """\
SwiftShip prohibited items.
Prohibited means not allowed. We never carry the following, whatever the packing.
Anything that can explode or catch fire, including fireworks, petrol, lighter fuel and gas canisters.
Loose lithium batteries that are not fitted inside a device.
Weapons, parts of weapons and ammunition.
Illegal drugs, and any medicine that is not sent by a licensed pharmacy.
Live animals and insects, and human or animal remains.
Cash, bank cards, lottery tickets and precious metals.
Fresh or frozen food that needs to stay cold.
Strong acids, bleach in large amounts and other chemicals with a hazard label.
If a prohibited item is found, the shipment is stopped at the depot. We will tell you, and where the law requires it we will tell the authorities. No refund of the postage is given, and no claim can be made for a prohibited item.
If you are unsure about an item, ask your depot before you book."""),
    ("Redelivery", """\
SwiftShip redelivery.
Redelivery means trying again after a delivery did not succeed.
We make up to two attempts for every parcel. The second attempt is automatic and free, on the next working day after the first.
You can change the day of the second attempt in your account, up to 6pm on the evening before. You can pick any working day within the next 5.
You can also ask for the parcel to go to a neighbour. Give the neighbour's house number and a first name. The neighbour must be on the same street.
If the second attempt fails, the parcel waits at the local depot for 7 days. Collect it with the card and photo identification, or someone you name can collect it with the card and your written permission.
A third attempt can be booked for a fee, paid in your account before the van leaves.
Business accounts can set opening hours, and we will only attempt delivery within them.
Every attempt, with its date and time, is listed on the tracking page."""),
    ("Safe place", """\
SwiftShip safe place deliveries.
A safe place is a spot you name where the driver can leave your parcel if you are out, such as a porch, a shed or behind a side gate.
Add it when you book, or in your account before the day of delivery. Describe it clearly: which side of the house, what colour door, and so on.
The driver takes a photo of the parcel in the safe place and adds it to your tracking page.
The driver may refuse a safe place that is visible from the road, is not dry, or cannot be reached safely. In that case a missed delivery card is left instead.
Please choose somewhere sheltered from rain. A parcel left in an open spot that you chose is at your own risk once the photo has been taken.
If the driver leaves it somewhere other than the place you named, we are responsible for any loss or water damage.
Safe place cannot be used for parcels that need a signature.
You can change or remove your safe place at any time before the delivery day."""),
    ("Signature on delivery", """\
SwiftShip signature on delivery.
Some senders ask for a signature. It means a person at the address must accept the parcel and sign on the driver's handheld device.
Choose it when you book. It costs a little extra and is shown in the price before you pay.
The person signing must be 16 or older. The driver records the name they give. For parcels marked as 18 and over, the driver asks to see photo identification and checks the date of birth.
A signature parcel is never left in a safe place and is not given to a neighbour unless you name the neighbour in your account before the delivery day.
If nobody can sign, the driver leaves a missed delivery card and we try again on the next working day.
The signature and the time are shown on the tracking page within an hour. Keep this if you need proof that the parcel arrived.
Business accounts can ask for signatures on every shipment with one setting."""),
    ("Saturday delivery", """\
SwiftShip Saturday delivery.
Saturday delivery is not offered. SwiftShip delivers Monday to Friday only, and there is no weekend service at any price.
A working day is Monday to Friday, not counting bank holidays. The promised date shown when you book is always a working day.
If you book on a Friday, the next day delivery service means the following Monday.
Depots do open on Saturday mornings, from 9am to midday, for collections only. You can pick up a parcel that is waiting there after a missed delivery card. Bring the card and photo identification.
Drivers do not collect parcels from your home at the weekend, and the booking page does not let you choose a Saturday or Sunday collection.
If you need something to arrive for a weekend, send it so that its promised date is the Friday before, and allow one spare working day.
Any advert offering a SwiftShip weekend delivery is not from us.
Please tell your depot if you see one."""),
    ("Refunds", """\
SwiftShip refunds.
You can cancel a booking and get a full refund of the postage at any time before the parcel is collected or handed in at a depot.
Once we have the parcel, the booking cannot be cancelled.
If we deliver after the promised date, you can ask for the postage to be refunded within 14 days. A delay caused by severe weather, road closures or a wrong address on the label is not covered.
If a parcel is lost, we refund the postage and pay for the contents up to the cover you bought. A parcel counts as lost when there has been no tracking update for 10 working days.
Refunds go back to the card or account that paid. Allow up to 5 working days for the money to show.
Business accounts get a credit on the next monthly bill instead of a card refund.
Refunds for damaged items follow the Claims for damage page.
Ask for a refund from your account, giving the tracking reference.
We confirm each request by email."""),
    ("Address changes", """\
SwiftShip address changes.
You can change the delivery address from your account until the parcel leaves the first depot. After that, the change may add one working day.
Once the parcel is out on a van for delivery, the address cannot be changed. Wait for the missed delivery card or contact the local depot.
A change within the same town is free. A change to a different town is charged as the difference between the two routes.
Check the new address carefully, including the house or flat number and the postcode. We deliver to the address on the booking, and a mistake made when booking is not covered by a refund.
If your parcel went to the wrong house and the label was correct, tell us within 48 hours. We check the photo and the driver's recorded location, and arrange to collect and redeliver it.
Moving house does not update old bookings. Change each open booking one by one.
We send a message to confirm every change."""),
    ("Packaging", """\
SwiftShip packaging guide.
Good packing is the best way to avoid a damaged parcel.
Use a strong new or nearly new box, a little larger than the item. Thin or already crushed boxes can give way when stacked.
Wrap each item separately. Leave at least 5 centimetres of cushioning, such as paper or bubble wrap, on every side.
Fill empty space so nothing moves when you shake the box gently.
Seal every seam with strong parcel tape. String and thin sticky tape can come loose in the sorting machine.
For glass or china, write Fragile on two sides and consider putting one box inside another.
Protect paper, books and electronics with a plastic bag inside the box, in case of rain.
Remove old labels, then fix the new one flat on the largest side. Add a second slip with the address inside the box.
Claims may be refused where the packing was clearly not strong enough for the contents.
Depot staff can show you a well packed example."""),
    ("Accessibility", """\
SwiftShip accessibility.
Accessibility means that everyone can use a service, whatever their abilities.
You can add a delivery note to your account, such as please allow extra time to reach the door, ring twice, or leave on the chair by the porch. Drivers see the note on their handheld device before they arrive.
The driver will wait longer at an address with such a note.
Drivers may carry a parcel just inside the front door if you ask and it is safe to do so. They will not go further into a home.
Text messages and email updates can both be switched on. The tracking page works with screen readers, which are programs that read the screen aloud.
All depots have a level entrance and a low counter. Staff will carry a parcel to your car.
Assistance dogs are welcome in every depot.
If something makes our service hard to use, tell your depot manager. We reply within 5 working days.
You do not have to explain why you need help."""),
]

FM_QUERIES = [
    ("squashed bananas", "damaged_produce"),
    ("nothing left on the shelves", "empty_shelves"),
    ("lovely fresh bread", "bakery_praise"),
    ("waited ages to pay", "long_queues"),
    ("staff went out of their way", "helpful_staff"),
]
SS_QUERIES = [
    ("parcel left in the rain", "damaged_parcel"),
    ("nobody knocked on my door", "missed_delivery"),
    ("days after the promised date", "late_delivery"),
    ("kind helpful driver", "friendly_driver"),
    ("delivered to the wrong house", "wrong_address"),
]


def read_names(path, id_column, name_column, extra=None):
    with open(path, newline="", encoding="ascii") as f:
        return [(int(r[id_column]), r[name_column], r.get(extra) if extra else None) for r in csv.DictReader(f)]


def distance(a, b):
    """Optimal string alignment distance, ignoring case."""
    a, b = a.lower(), b.lower()
    d = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(len(a) + 1):
        d[i][0] = i
    for j in range(len(b) + 1):
        d[0][j] = j
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            d[i][j] = min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                d[i][j] = min(d[i][j], d[i - 2][j - 2] + 1)
    return d[-1][-1]


def best_match(typed, names):
    """The one name within distance 2 of the typed text, or None (too far, or a tie)."""
    scored = sorted((distance(typed, n), n) for n in names)
    if scored[0][0] > 2 or (len(scored) > 1 and scored[1][0] == scored[0][0]):
        return None
    return scored[0][1]


def misspell(rng, name, names):
    """One or two typing slips that still point at exactly this name."""
    while True:
        text = name
        for _ in range(rng.choice([1, 1, 2])):
            i = rng.randrange(1, len(text) - 1)
            kind = rng.choice(["drop", "double", "swap"])
            if kind == "drop":
                text = text[:i] + text[i + 1:]
            elif kind == "double":
                text = text[:i] + text[i] + text[i:]
            else:
                text = text[:i] + text[i + 1] + text[i] + text[i + 2:]
        text = text.strip()
        if "  " not in text and distance(text, name) >= 1 and best_match(text, names) == name:
            return text


def make_inbox(rng, themes, damaged_theme, damaged_pools, pick_target, far_name, names, ref, id_field, with_store):
    ids = list(range(1, ROWS + 1))
    theme_list = [list(themes)[i % len(themes)] for i in range(ROWS)]
    rng.shuffle(theme_list)

    faulty = rng.sample(ids, NOT_JSON + BAD_RATING + NEAR_TYPOS + FAR_TYPOS)
    cut = set(faulty[:NOT_JSON])
    bad = faulty[NOT_JSON:NOT_JSON + BAD_RATING]
    near = set(faulty[NOT_JSON + BAD_RATING:NOT_JSON + BAD_RATING + NEAR_TYPOS])
    far = set(faulty[-FAR_TYPOS:])
    bad_values = dict(zip(bad, [0, 6, 7, 10, -1, 9]))

    readable = [i for i in ids if i not in cut]
    emails = set(rng.sample(readable, EMAILS))
    phones = set(rng.sample(readable, PHONES))
    refs = set(rng.sample(readable, REFS))

    rows, labels, damaged_seen, received = [], {}, 0, RECEIVED_START
    for rid, theme in zip(ids, theme_list):
        ratings, openings, endings = themes[theme]
        if theme == damaged_theme:
            openings = damaged_pools[damaged_seen % 2]  # every second one avoids the three words
            damaged_seen += 1
        target_id, target_name, word = pick_target(rng, theme)
        text = " ".join(part for part in (rng.choice(openings).format(item=word), rng.choice(endings)) if part)
        if rid in emails:
            text += f" Please email me at {rng.choice(NAMES)}.{rng.choice('abcdefghjklmnprst')}@example.com."
        if rid in phones:
            text += f" Call me on 07700 900{rng.randrange(1000):03d}."
        if rid in refs:
            text += " " + ref(rng)
        typed = target_name
        if rid in near:
            typed = misspell(rng, target_name, names)
        elif rid in far:
            typed = far_name(target_name)
            assert best_match(typed, names) is None and typed not in names

        payload = {id_field: rid}
        if with_store:
            payload["store_id"] = rng.randrange(1, 41)
        payload["product" if with_store else "depot"] = typed
        payload["rating"] = bad_values.get(rid, rng.choice(ratings))
        payload["text"] = text
        payload["channel"] = rng.choice(["app", "web"])
        payload["tags"] = rng.sample(["weekend", "evening", "morning", "first-visit", "repeat"], rng.choice([0, 0, 1, 2]))
        body = json.dumps(payload)
        if rid in cut:
            body = body[: len(body) * 3 // 5]
        received += timedelta(seconds=rng.randrange(600, 5400))
        rows.append((rid, received.strftime("%Y-%m-%d %H:%M:%S"), body))
        if rid not in cut and rid not in bad_values and rid not in far:
            labels[rid] = theme
    return rows, labels


def sql_text(value):
    """An N'...' literal. Line ends become NCHAR(10), so copying the script cannot add CR characters."""
    return "N'" + value.replace("'", "''").replace("\n", "' + NCHAR(10) + N'") + "'"


def write_insert(path, table, columns, keys, rows):
    values = ",\n".join(
        "(" + ", ".join(str(v) if isinstance(v, int) else sql_text(v) for v in row) + ")" for row in rows)
    match = " AND ".join(f"t.{k} = v.{k}" for k in keys)
    script = (
        "-- Generated by generate_gen_ai_data.py. Do not edit by hand.\n"
        "-- Safe to run twice: only rows whose key is missing are inserted.\n"
        "SET NOCOUNT ON;\n\n"
        f"INSERT INTO dbo.{table} ({', '.join(columns)})\n"
        f"SELECT {', '.join('v.' + c for c in columns)}\n"
        "FROM (VALUES\n"
        f"{values}\n"
        f") AS v ({', '.join(columns)})\n"
        f"WHERE NOT EXISTS (SELECT 1 FROM dbo.{table} AS t WHERE {match});\n"
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(script, encoding="ascii", newline="\n")


def write_company(root, inbox_table, rows, pages_table, pages, judgement_table, id_field, queries, labels):
    folder = root / "sql" / "m12"
    write_insert(folder / f"{inbox_table}.sql", inbox_table,
                 ["inbox_id", "received_at", "payload"], ["inbox_id"], rows)
    write_insert(folder / f"{pages_table}.sql", pages_table, ["page_id", "title", "body"], ["page_id"],
                 [(i, title, body) for i, (title, body) in enumerate(pages, start=1)])
    judgements = [(qid, text, rid) for qid, (text, theme) in enumerate(queries, start=1)
                  for rid in sorted(labels) if labels[rid] == theme]
    write_insert(folder / f"{judgement_table}.sql", judgement_table,
                 ["query_id", "query_text", id_field], ["query_id", id_field], judgements)


def generate_freshmart(out):
    rng = random.Random(f"{SEED}-freshmart")
    products = read_names(HERE / "freshmart" / "products.csv", "product_id", "product_name", "category")
    active = read_names(HERE / "freshmart" / "products.csv", "product_id", "product_name", "is_active")
    on_sale = {pid for pid, _, flag in active if flag == "1"}
    names = [p[1] for p in products]

    def base(name):
        return name.rsplit(" ", 1)[0]

    def pick(rng, theme):
        pool = [p for p in products if p[0] in on_sale]
        if theme == "damaged_produce":
            pool = [p for p in pool if base(p[1]) in DAMAGE_FRUIT]
        elif theme == "bakery_praise":
            # plural bakery names only, so "the ... were" reads correctly
            pool = [p for p in pool if p[2] == "Bakery" and base(p[1]).endswith("s")]
        pid, name, _ = rng.choice(pool)
        return pid, name, base(name).lower()

    rows, labels = make_inbox(rng, FM_THEMES, "damaged_produce", [FM_DAMAGED_WITH, FM_DAMAGED_WITHOUT], pick,
                              base, names, lambda r: f"My order was FM-{r.randrange(1000000):06d}.",
                              "review_id", True)
    write_company(out / "freshmart", "review_inbox", rows, "catalogue_pages", FM_PAGES,
                  "search_judgements", "review_id", FM_QUERIES, labels)


def generate_swiftship(out):
    rng = random.Random(f"{SEED}-swiftship")
    depots = read_names(HERE / "swiftship" / "depots.csv", "depot_id", "depot_name")
    names = [d[1] for d in depots]
    # Depot 12 is renamed by the December changes script, so no feedback names it.
    stable = [d for d in depots if d[0] != 12]

    def pick(rng, theme):
        did, name, _ = rng.choice(stable)
        return did, name, "parcel"

    rows, labels = make_inbox(rng, SS_THEMES, "damaged_parcel", [SS_DAMAGED_WITH, SS_DAMAGED_WITHOUT], pick,
                              lambda name: name.split(" ")[1], names,
                              lambda r: f"Tracking ref SS-{r.randrange(100000000):08d}.",
                              "feedback_id", False)
    write_company(out / "swiftship", "feedback_inbox", rows, "policy_pages", SS_PAGES,
                  "feedback_judgements", "feedback_id", SS_QUERIES, labels)


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--out", type=Path, default=HERE, help="folder to write into")
    args = parser.parse_args()
    generate_freshmart(args.out)
    generate_swiftship(args.out)


if __name__ == "__main__":
    main()
