export type ReleaseNote = {
  version: string;
  date: string;
  title: string;
  highlights: string[];
};

export const RELEASES: ReleaseNote[] = [
  {
    version: "0.18.0",
    date: "2026-12-16",
    title: "Recording you can trust",
    highlights: [
      "A half-filled game is kept on your phone for 12 hours, so switching apps or reloading doesn't lose it. Photos need picking again.",
      "If saving fails, everything you typed stays put, and trying again won't record the game twice.",
      "The save button stays in reach and shows who won before you tap it.",
      "Finishing order: tap players from first to last, drag to rearrange, and mark ties.",
      "Forgot a score or place? Jogo names who's missing and lets you save anyway. Scores like 3,5 work too.",
      "Big photos are shrunk before they upload, and you're told if one doesn't make it.",
      "The result page leads with who won, then lists everyone in order.",
      "Search for a game you don't have yet and add it on the spot, or start recording straight from a game's page.",
      "A clearer menu with icons, bigger buttons, and easier-to-read player circles.",
    ],
  },
  {
    version: "0.17.1",
    date: "2026-12-13",
    title: "Better player cards",
    highlights: [
      "Player cards now show a Skill-over-time chart and your achievements, and the share image includes both.",
      "Recent form reads as W and L, latest on the right, with the tally beside it (for example 6–4).",
      "Choosing your card's username is clearer: you type just your name, and the full link previews below as you go.",
      "Jogo checks whether a username is available as you type.",
      "Choose whether achievements show on your card.",
      "Show a QR code of your card link so friends can open it at the table.",
    ],
  },
  {
    version: "0.17.0",
    date: "2026-12-13",
    title: "Your player profile",
    highlights: [
      "Share your player card: pick a username to get a public page at /u/yourname, with a preview image for chats and a Download image button.",
      "Choose what your card shows (Skill, win rate, favourite games, top rival), make it private anytime, and your username stays yours.",
      "Player pages show head to head against everyone, with your own record first.",
      "Recent form as win/loss dots and a top rival line at the top of each player page.",
      "Toughest games: the games a player wins least, next to their best games.",
      "Settings links straight to your own profile.",
    ],
  },
  {
    version: "0.16.0",
    date: "2026-12-12",
    title: "Members and History, upgraded",
    highlights: [
      "Members are full-width cards with each person's Skill, wins, win rate, games played, favourite game, and when they last played.",
      "Sort members by most wins, highest Skill, best win rate, most games, recently active, or name.",
      "History groups games by night, with a heading that links to that night's page.",
      "Filter History by people: tap faces to see games they all played, or games one of them won.",
      "Filter History by kind of game: head-to-head, teams, or co-op.",
    ],
  },
  {
    version: "0.15.0",
    date: "2026-12-12",
    title: "Faces, not names",
    highlights: [
      "Winners show as people's colored circles with a 👑 on Games, History, game nights, game pages, and the Scoreboard. Hover a circle for the name.",
      "Each game card shows who has played it, most plays first, so you can see whose game it is at a glance.",
      "Filter games by people: tap who's here to see games they've all played, or switch to games none of them have played yet.",
    ],
  },
  {
    version: "0.14.0",
    date: "2026-12-12",
    title: "A better Games page",
    highlights: [
      "Games are full-width cards of equal height, with box art, players, play time, top winner, last played, and your rating at a glance.",
      "Filter by player count, play time, category, or co-op, and search by name. Filters apply as you change them and can be bookmarked.",
      "Sort by name, most played, recently played, not played lately, your rating, BGG rating, fewest players, shortest play time, or lightest.",
      "Switch between Cards and a compact List for big collections.",
      "Every game has a Play button that opens Play with that game already picked.",
    ],
  },
  {
    version: "0.13.1",
    date: "2026-12-12",
    title: "Polish pass",
    highlights: [
      "Deleting a game result now asks first, with a clear warning, so one stray tap can't erase it.",
      "If a page fails to load you get a friendly Jogo screen with Try again, not a bare error.",
      "The player score that moves after every game is now called Skill, so it isn't confused with your 1–10 game ratings.",
      "Error messages and confirmations look the same everywhere and suit every theme.",
      "Game, player, and Reports pages show loading placeholders shaped like the page.",
      "Browsing the catalog shows BoardGameGeek games and your group's own, not other groups' made-up entries.",
      "Behind the scenes: game times stay exactly as entered, guaranteed by pinning the server's time zone.",
    ],
  },
  {
    version: "0.13.0",
    date: "2026-12-10",
    title: "BoardGameGeek inside Jogo",
    highlights: [
      "Add games by searching BoardGameGeek as you type, on the Games page or straight from Play. Players, play time, age, and box art fill in for you.",
      "Link games you already have to BoardGameGeek from Manage game. Your name for a game always stays.",
      "Game pages show box art, play time, age, and BGG's rating and complexity next to your group's own ratings. Games list shows box art too.",
      "Play warns when you pick more (or fewer) players than a game supports, and starts co-op games in co-op mode.",
    ],
  },
  {
    version: "0.12.0",
    date: "2026-12-09",
    title: "Edit and merge games",
    highlights: [
      "Group owners can now rename a game and edit its details from Manage game on its page. Renaming updates past games too.",
      "Entered the same game twice? Merge it into the right one: your group's plays and ratings move over, and other groups aren't affected.",
      "The Games page flags likely duplicates, like typos or different capitalisation, so you can merge them in a couple of taps.",
      "Games nobody has played can be deleted from the catalog.",
    ],
  },
  {
    version: "0.11.0",
    date: "2026-12-08",
    title: "Rate your games",
    highlights: [
      "Rate any game you played from 1 to 10, right on its page in History. Your rating of a game is the average of the plays you rated in any of your groups; skipped plays don't count.",
      "When someone else records a game you were in, Jogo emails you a one-tap rating. No sign-in needed. Turn these off in Settings or from the email.",
      "Each game's page shows how everyone rates it, and player pages show their favourite games.",
    ],
  },
  {
    version: "0.10.1",
    date: "2026-12-06",
    title: "Play again, and a steadier bottom menu",
    highlights: [
      "Play again: after logging a game, start the next round with the same game, players, mode, and teams in one tap, or keep the players and pick a new game.",
      "Fixed: in the home-screen app the bottom menu could slide with the page when scrolling past the top or bottom.",
    ],
  },
  {
    version: "0.10.0",
    date: "2026-12-05",
    title: "Record book, game champions, and account settings",
    highlights: [
      "New Record book tab in Reports: longest streaks, biggest nights, upsets, winning margins, best partnerships, and the best score in every game.",
      "Each game’s page crowns a champion (highest rating in that game, 3+ games) and shows ratings for that game alone.",
      "Fixed: in Low score wins games the Play form pre-selected the highest score as the winner. Scores now decide the winner; tap only to break a tie.",
      "Settings has a Your account section: change your name or password, or delete your account.",
    ],
  },
  {
    version: "0.9.0",
    date: "2026-12-05",
    title: "Teams, co-op, ratings, and a faster History",
    highlights: [
      "Team games: split players into teams and pick the winning team. Best teams and partners show on the Scoreboard and Reports.",
      "Co-op games: record whether the group beat the game. Co-op results get their own record and stay out of head-to-head stats.",
      "Ratings: an Elo-style rating for every player, with each game’s rating change and a rating history on player pages.",
      "History loads 25 games at a time, filters apply as you change them, and search covers game names, notes, and highlights.",
      "Owners can import past games from a CSV file (the same format as the Reports export), with a preview before anything is saved.",
      "Add Jogo to your phone’s home screen with its own icon, and shared links show a proper preview card.",
      "Games page loads much faster, plus friendlier loading and not-found pages.",
    ],
  },
  {
    version: "0.8.0",
    date: "2026-12-04",
    title: "Nights, year calendar, and personal stats",
    highlights: [
      "GitHub-style game calendar with year picker; click a day to open that game night.",
      "Dedicated Night page lists every game, winners, and highlights for the date.",
      "Reports tabs: Your stats (overall or filtered by group) and Group reports.",
      "Optional email when adding a guest — links an existing account or sends an invite.",
    ],
  },
  {
    version: "0.7.0",
    date: "2026-12-03",
    title: "Guests, game modes, highlights, and achievements",
    highlights: [
      "Guests: add occasional players who aren’t auto-selected and can be included in stats with one toggle.",
      "Record games by winner, by score, or by place.",
      "Add a highlight note and photo to any game, and undo a just-recorded game.",
      "Achievements unlock as you play and show on player pages and the dashboard.",
      "Head-to-head “vs you” records on Reports and player pages.",
      "Reports gain a date range and CSV export.",
      "Dashboard teaches new groups how to get their first rivalry going.",
    ],
  },
  {
    version: "0.6.0",
    date: "2026-04-02",
    title: "Landing, history faces, and richer reports",
    highlights: [
      "Homepage hero shows what Jogo is with a clear Start tracking CTA (Releases stays under See what’s new).",
      "Competition ranking on Most games played (and most-played titles) matches All-time wins.",
      "Play and Settings use the same content width as the rest of the app.",
      "History rows show overlapping player circles with the winner highlighted on the right.",
      "Reports adds a 12-week game calendar, night-by-night winners, nights count, and top rivalry.",
      "Dashboard shortcut to Reports.",
    ],
  },
  {
    version: "0.5.0",
    date: "2026-04-02",
    title: "Reports, smarter picks, and fairer ties",
    highlights: [
      "Public Releases page linked from the homepage.",
      "Click the group name in the nav to switch groups.",
      "Play quick picks: union of 5 most recent + 5 most played, listed A–Z.",
      "Tied champions and top winners show every tied player; all-time wins uses competition ranking (ties show —, next place skips).",
      "Current streaks are per-game with the game name on each line; Hot streak stays overall consecutive wins.",
      "New Reports page with wins, plays, and win% breakdowns.",
    ],
  },
  {
    version: "0.4.1",
    date: "2026-04-02",
    title: "Build fix for join links",
    highlights: [
      "Moved join-link TTL constant to a client-safe module so Docker / Next builds no longer fail on the Members page.",
    ],
  },
  {
    version: "0.4.0",
    date: "2026-04-02",
    title: "Join links, co-owners, and clearer permissions",
    highlights: [
      "Owners can create shareable join links; guests sign up or sign in and join the group.",
      "Members can record games; owners/co-owners edit scores and delete sessions.",
      "Recorders get a 15-minute grace window to fix their own entry.",
      "Promote linked members to co-owners; transfer primary ownership; leave a group as an ex-member (history kept).",
    ],
  },
  {
    version: "0.3.0",
    date: "2026-04-01",
    title: "Multi-group game nights",
    highlights: [
      "Rebranded from family-only framing to game night groups.",
      "Nav Family → Members; manage multiple groups in Settings (switch, rename, create).",
      "Container runtime moved to /opt/jogo for Caravela compatibility.",
    ],
  },
  {
    version: "0.2.0",
    date: "2026-04-01",
    title: "Family edits, game detail, neon favicon",
    highlights: [
      "Neon J favicon and apple icon.",
      "Password-manager friendlier login and signup fields.",
      "Add-member UX: visible selected color, cleared name after add, 12 avatar colors.",
      "Edit/retire/remove members; owner listed first; email invites on player page.",
      "Game detail pages with standings; games list defaults to titles your group has played.",
    ],
  },
  {
    version: "0.1.0",
    date: "2026-03-01",
    title: "Initial Jogo MVP",
    highlights: [
      "Track game nights, record winners, and browse shared history.",
      "Dashboard scoreboard, play logging, games catalog, and member roster.",
      "Deployable on Caravela with MySQL / MariaDB and Better Auth.",
    ],
  },
];
