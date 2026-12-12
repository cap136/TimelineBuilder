# Timeline Builder

A year timeline for teachers. Answer a few questions (room type, ages or grades, standards, subjects, dates, unit length) and get a draft timeline of units, one lane per subject. Then move it around: drag units, stretch them, rename them, park them, delete them, and save the whole thing as a template.

Site: https://cap136.github.io/TimelineBuilder/

## Room types and age spans

Every starting template follows Ohio's limits for special education classes in [OAC 3301-51-09](https://codes.ohio.gov/ohio-administrative-code/rule-3301-51-09) (I)(2): students in one instructional period can be at most **60 months** apart in age (most categories) or **48 months** apart (emotional disturbance; hearing, visual, orthopedic and other health impairments).

| Room type | Age span | Templates |
| --- | --- | --- |
| General education | No state limit (single grades and 2 to 3 grade splits) | 36 |
| Preschool | Ages 3 to 5 | 6 |
| Multi-category, Intellectual disabilities, Specific learning disabilities, Multiple disabilities, Autism / deaf-blindness / TBI | 60 months (up to 5 grade levels) | 60 each |
| Emotional disturbance; Hearing, visual, orthopedic, other health | 48 months (up to 4 grade levels) | 50 each |

Grade spans run from K through grade 12 plus **ages 18-21** (transition). They are a starting point: the rule counts months between birthdates, so the New timeline page has an **age span checker** (it never saves the dates). Caseload and class-size notes for each room type are shown when you pick it.

## Standards

`data/standards.json` holds the standards the drafts pull from:

- Ohio Learning Standards and Ohio Extended Standards (from the Lesson Planner's standards bank)
- Ohio SEL Standards (K-12, by band)
- Ohio Early Learning and Development Standards (2022), at strand level, for preschool

Each lane's units are built from the standards' domains (for example Reading: Literature, Operations and Algebraic Thinking, Self-Awareness). Large domains are split into parts.

## Editing

- **Drag** a unit to move it along the year or into another lane. It slots in where you drop it and the other units slide over to make room or fill the gap.
- **Drag its left edge** to change its start date (the unit before it stretches or shrinks to meet it). **Drag its right edge** to change its end date (the unit after it starts right when this one ends). The edit box has the same Starts and Ends dates.
- **Minutes per lesson** can be set for each unit in its edit box. Leave it blank to use the timeline's default.
- **Tap its name** to rename it in place. **Tap the dots** for the edit box (drag it by its top bar, Shrink it, or close it). **Tap ×** to park it.
- **Parked** tray: units you park, and units that did not fit in the year. Drag one back onto a lane.
- **Double-tap** an empty spot in a lane to add a unit.
- **Snap units together** (on by default): units in a lane stay end to end. Turn it off to place units freely with gaps or overlaps.
- Lanes: tap a lane name to rename it, drag the dots to reorder, × to remove (its units go to Parked).
- **Undo**, **Redo** and **History** at the top of the timeline: up to 60 steps per timeline, kept in the browser through a reload. History lists each change, newest first, with Undo back to here. Ctrl/Cmd+Z undoes, Ctrl/Cmd+Shift+Z or Ctrl+Y redoes. Everything saves on its own.
- Units are placed by school day, so adding a snow day or changing the dates slides everything to fit.
- **Send to Lesson Planner** (in a unit's edit box) opens the Lesson Planner with the unit as a new plan, with its date and standards.

## Saving and Shared rooms

Without a sheet, timelines save in the browser (Settings has backup download and load).

With the Timeline sheet connected, timelines and templates save to the sheet under each teacher's sync code (so a phone and a computer match), and **Shared rooms** turn on: make a room, give the room code to your team, and everyone in the room can open, change and copy the room's timelines.

### Connect the sheet (once, about 5 minutes)

1. Make a Google Sheet named **Timeline Builder**. Extensions → Apps Script. Paste [`connect/timeline-connect.gs`](connect/timeline-connect.gs) as Code.gs.
2. Run **setup** once and allow it.
3. Deploy → New deployment → Web app. Execute as **Me**, Who has access **Anyone**. Copy the Web app URL.
4. Put the URL in `config.js` (`api: '...'`) on GitHub, or paste it in **Settings** on the site.

No student information is saved. Keep names and birthdays out of timeline notes.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page |
| `style.css` | The look (matches the Lesson Planner) |
| `app.js` | Questions, room types, drafts, the timeline, rooms |
| `config.js` | Sheet web app link and Lesson Planner link for this copy |
| `data/standards.json` | Ohio, Extended, SEL and Early Learning standards |
| `connect/timeline-connect.gs` | The Apps Script for the sheet and Shared rooms |

## Links

- `?v=new`, `?v=rooms`, `?v=shared` open that page. `?open=<id>` opens a timeline.
