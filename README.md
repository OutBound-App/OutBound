# OutBound

OutBound is a group travel planning app that keeps trip itineraries in one place. Group members can pitch activities, vote on what makes the cut, and follow a shared schedule throughout their trip.

## Features

### Trip management

- Group dashboard showing destination, dates, trip details, and active members.
- Host controls to update details, cancel trips, or make manual schedule changes without a vote.
- Member invites by username or email, with options to accept or decline.

### Activity proposals and voting

- Staging area where members suggest activities with a title, time, location, and price.
- Group voting to approve activities and add them directly to the trip calendar.
- Voting to remove events if plans change.

### Itinerary and tools

- Calendar showing confirmed events, locations, scheduled times, and booking notes.
- Expense tracker to log shared costs, note who paid, and see who owes what.
- Search and category filters for food, transit, lodging, and specific days.
- Interactive map showing daily stops and route order.

## Setup and Installation

### Prerequisites

- Node.js
- MongoDB running locally (default: `mongodb://127.0.0.1:27017/`)

### Steps

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a `.env` file from `.env.example` and fill in your values:

   ```bash
   cp .env.example .env
   ```

   Update `MONGO_URI`, `PORT` (defaults to `3000`), and `SESSION_SECRET`. Set `GOOGLE_MAPS_API_KEY` and `GOOGLE_MAPS_MAP_ID` if you want Google Maps features enabled.

3. Seed the database with sample data:

   ```bash
   npm run seed
   ```

4. Start the server:

   ```bash
   npm start
   ```

   Open `http://localhost:3000` in your browser.

## Linting and Formatting

- `npm run lint`: Check JavaScript files with ESLint.
- `npm run lint:fix`: Fix ESLint issues automatically where possible.
- `npm run format`: Format JS, CSS, JSON, and Markdown files with Prettier (`.handlebars` templates are excluded).
- `npm run format:check`: Check formatting without changing files.
