# Leverage

![tests](https://github.com/agile-students-fall2026/generic-mern-stack-project-leverage/actions/workflows/tests.yml/badge.svg)

Leverage is a mobile web app that helps renters make better decisions when renting an apartment or negotiating their rent.

**Live app:** http://159.203.113.115

Log in as the demo renter `maya.rahman@example.com` / `password123`, or the demo landlord `daniel.ortiz@example.com` / `password123`. It's a mobile web app, so it looks best at phone size.

## Product Vision Statement

For renters in expensive cities, especially students, recent graduates and international renters with limited credit history, who struggle to tell whether a rent is fair and to prove they are reliable tenants, Leverage is a mobile web app that compares an apartment's rent with similar apartments nearby, tracks where local rents are heading, and turns a renter's payment history into a verified Reliability Report they can share privately. Unlike rental listing sites that only show asking prices, Leverage gives renters real evidence they can use when applying for an apartment or negotiating a rent increase.

## Team

| Name    | GitHub                                                   |
| ------- | -------------------------------------------------------- |
| Hamza   | [@muhammadhamza206](https://github.com/muhammadhamza206) |
| Kashish | [@kashu0604](https://github.com/kashu0604)               |
| Izen    | [@izzennn](https://github.com/izzennn)                   |
| Noor    | [@noor-kh](https://github.com/noor-kh)                   |
| Rania   | [@raniaaamer999](https://github.com/raniaaamer999)       |
| Hashim  | [@Motabagani](https://github.com/Motabagani)             |

## How the project came to be

Leverage started as a project proposal for the Agile Software Development and DevOps course at NYU. Several of us have dealt with renting in New York City ourselves, and kept running into the same two problems: not knowing whether an asking rent was fair, and being asked for a guarantor despite always paying rent on time. The team chose this proposal because it solves a real problem that we, our friends and many other students face, and because we can easily reach real users to test it.

## What and why?

When looking for an apartment, renters usually only see the asking price. They often do not know if that price is actually fair compared to similar apartments nearby, or how much rents in the area have been changing. This makes it difficult to know whether they are getting a good deal.

Renters can also have trouble proving that they are reliable tenants. This is especially true for people with limited credit history, such as international students, recent immigrants, or people renting for the first time. Someone might have years of rental history and always pay on time but still be asked for a guarantor because they do not have enough credit history.

Leverage brings these two problems together. It helps renters understand **what an apartment should cost, where the area is heading, and how they can prove that they are a reliable tenant.**

The goal is to give renters information they can actually use when applying for an apartment or negotiating a rent increase.

## For whom?

Our main users are renters in expensive cities.

This especially includes:

- International students and recent immigrants with limited US credit history
- Students and recent graduates renting for the first time
- Long-term renters dealing with a rent increase or renewal
- Anyone who wants to know whether an apartment is fairly priced

These are real users that we can reach through our own university community, friends, and other renters. We can also talk to housing offices and tenant organizations to better understand the problems renters face.

Small landlords could also benefit from the app. A renter could choose to share a Reliability Report showing their history of paying rent on time, giving landlords useful information without giving them access to the renter's private financial transactions.

## How?

Leverage has four main parts.

### 1. Check an apartment

A renter enters an apartment's address and asking rent. Leverage compares it with similar apartments nearby and available public housing data.

For example, it could show:

> **$2,650/month**
> Similar apartments nearby: $2,400 to $2,500
> This apartment is about 8% above the local average.

The app also shows how rents in the area have changed and other information that helps the renter understand where the neighborhood may be heading during their lease.

### 2. Create a Reliability Report

Renters can connect their bank account or upload statements to verify their rental payment history.

Leverage creates a simple report showing information such as:

- Number of months of verified rent payments
- On-time payment history
- Income stability
- Rent compared to income

The renter controls what they share. A landlord sees the summary and verification, not the renter's private transactions.

### 3. Help negotiate

When applying for an apartment or receiving a rent increase, Leverage helps the renter understand their position.

It shows comparable rents and the renter's own payment history, then helps them create a short message to send to their landlord.

For example:

> Similar two-bedroom apartments nearby are renting for around $2,450. Based on the local market and my history of paying rent on time, I would like to discuss the proposed rent increase.

The renter can then record what happened, such as whether the landlord lowered the rent or accepted their application.

### 4. Keep watching

After checking an apartment, users can continue to follow the area. Leverage notifies them when there are major changes in local rents or other neighborhood information.

This makes the app useful after someone has already signed a lease, especially when their renewal comes up.

## Scope

The first version focuses on NYC instead of trying to support every location. We use publicly available housing and neighborhood data and focus on making that information easy for renters to understand.

The main parts of the project are:

- A mobile interface for checking apartments
- Collecting and organizing rental and neighborhood data
- Comparing apartments with nearby rentals
- Creating a Reliability Report
- Allowing renters to privately share their report
- A negotiation flow for applications and rent increases
- A way for users to track changes in an area

We are not building apartment listings, payment processing, a native mobile app, or a nationwide system. These features could be considered in the future, but they are not necessary for the first version.

The goal for the semester is to build a working version that real renters can test and use, rather than a complete rental platform.

## Contributing

Please read [CONTRIBUTING.md](./CONTRIBUTING.md) for our team norms, git workflow, rules for contributing, and how to set up the local development environment.

## Building and testing

### Requirements

- [Node.js](https://nodejs.org/) 22.22 or newer (check with `node -v`)
- [git](https://git-scm.com/)

### 1. Get the code

```bash
git clone https://github.com/agile-students-fall2026/generic-mern-stack-project-leverage.git
cd generic-mern-stack-project-leverage
```

### 2. Run the back-end

The back-end stores its data in a MongoDB Atlas database, so it needs two secrets: the database connection string and the JWT secret used for logging in.

1. Get the real `.env` file for the back-end from the team's Discord channel (the course admins have it too), and put it in `back-end/` as `back-end/.env`. If you only have the values, make the file from the example instead and fill them in:

   ```bash
   cd back-end
   cp .env.example .env
   ```

   `back-end/.env` must have `MONGODB_URI`, `JWT_SECRET` and `JWT_EXP_DAYS=7`. Never commit this file or paste its values anywhere: `.env` files are listed in `.gitignore`.

2. In a terminal, from the repository root, install the packages and load the starting data once:

   ```bash
   cd back-end
   npm install
   npm run seed
   ```

   `npm run seed` replaces what is in the database with the demo data from `back-end/data/` (the demo renter Maya and her bank connection, Reliability Report and share links, and the demo landlord Daniel, who has opened two of her links). It prints a line for each kind of data it adds. Run it again any time you want to reset the demo data, but tell the team first, because it also removes any accounts made since.

3. Start the server:

   ```bash
   npm run dev
   ```

The Express server starts on [http://localhost:3000](http://localhost:3000) and prints `Server running on port: 3000` and `Connected to MongoDB`. Leave this terminal running. Opening [http://localhost:3000](http://localhost:3000) in a browser shows `Leverage back-end is running`.

**Demo log in:** renter `maya.rahman@example.com` / `password123`, or landlord `daniel.ortiz@example.com` / `password123`. Both accounts are added by `npm run seed`.

### 3. Run the front-end

In a second terminal, from the repository root:

```bash
cd front-end
cp .env.example .env
npm install
npm run dev
```

On Windows, use `copy .env.example .env` instead of `cp .env.example .env`.

The `.env` file tells the front-end where the back-end is running (`VITE_SERVER_HOSTNAME=http://localhost:3000`). It contains no passwords or keys. `.env` files are listed in `.gitignore`, so they are never committed.

Then open http://localhost:5173 in your browser. Leverage is a mobile web app, so it is best viewed at phone size (in Chrome: DevTools → Toggle device toolbar). The back-end must be running for the app to load its data.

Useful pages to start from:

- Renter flow: http://localhost:5173/signup or http://localhost:5173/
- Landlord flow: http://localhost:5173/landlord
- A shared report opened from a link, without an account: http://localhost:5173/r/rpt-104
- Forgot password: http://localhost:5173/forgot-password (there's no email service yet, so the reset link is printed in the back-end terminal)

### Run the back-end tests

Inside `back-end/`:

- `npm test` runs the unit tests (mocha and chai)
- `npm run coverage` runs the unit tests and shows how much of the back-end code they cover (c8)

The tests use the same `back-end/.env`, but run against a separate `leverage-test` database, so they never change the app's data or the demo data. Each test creates the users and data it needs, so the tests don't depend on `npm run seed`.

### Continuous integration

Every push and pull request runs the GitHub Actions workflow in `.github/workflows/tests.yml`, which has two jobs:

- **back-end**: starts a throwaway MongoDB database, makes a test `.env` with a random JWT secret, then runs `npm run coverage` (the unit tests and the coverage report)
- **front-end**: runs `npm run lint` and `npm run build`

No real credentials are used, so the workflow never touches the Atlas database. To see the results, open the **Actions** tab on GitHub, or look at the checks at the bottom of a pull request. The badge at the top of this README shows whether the latest run passed.

### Deployment

The live app runs on a Digital Ocean Droplet (Ubuntu 24.04, 1 GB, New York) at http://159.203.113.115. The front-end and the back-end run on the same Droplet, each on its own port:

| Part      | Where it runs                             | How                                                                                              |
| --------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Front-end | Port 80, at http://159.203.113.115        | Built with `npm run build` and served by Nginx from `/var/www/leverage`                          |
| Back-end  | Port 3000, at http://159.203.113.115:3000 | Kept running by pm2 as `leverage-back-end`                                                       |
| Database  | MongoDB Atlas                             | The same database as local development. Atlas **Network Access** allows the Droplet's IP address |

These steps are for a team member whose SSH key has been added to the Droplet. Log in with:

```bash
ssh root@159.203.113.115
```

The code is cloned at `/root/generic-mern-stack-project-leverage`. Node 22, git and pm2 are installed.

**Back-end (first time).** Type `back-end/.env` in by hand on the Droplet, with the same values as your local one (from the team's Discord channel). Never commit it or paste it anywhere.

```bash
cd ~/generic-mern-stack-project-leverage/back-end
nano .env
npm install
pm2 start server.js --name leverage-back-end
pm2 save
pm2 startup
```

`pm2 startup` prints one more command to run, so the back-end starts again if the Droplet restarts. Check it with `pm2 status`, or open http://159.203.113.115:3000, which shows `Leverage back-end is running`.

**Front-end (first time).** The front-end's `.env` points it at the back-end on the Droplet. It has no secrets.

```bash
cd ~/generic-mern-stack-project-leverage/front-end
echo "VITE_SERVER_HOSTNAME=http://159.203.113.115:3000" > .env
npm install
npm run build
mkdir -p /var/www/leverage
cp -r dist/* /var/www/leverage/
apt install -y nginx
cp ../deployment/nginx-leverage.conf /etc/nginx/sites-available/leverage
ln -s /etc/nginx/sites-available/leverage /etc/nginx/sites-enabled/
rm /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx
```

The Nginx site in `deployment/nginx-leverage.conf` serves the built app on port 80, and sends every path that isn't a real file to `index.html`, so reloading a screen like `/report` works.

**Redeploying after new merges to `master`:**

```bash
ssh root@159.203.113.115
cd ~/generic-mern-stack-project-leverage
git pull
cd back-end && npm install && pm2 restart leverage-back-end
cd ../front-end && npm install && npm run build && cp -r dist/* /var/www/leverage/
```

Then open http://159.203.113.115, log in as Maya and click through one screen to check it.

**Don't run `npm run seed` on the Droplet without telling the team first.** The live app uses the same Atlas database, so it would reset the demo data and remove every account made since.

### Other commands

Inside `front-end/`:

- `npm run lint` checks the code for problems
- `npm run build` makes a production build in `front-end/dist/`

Inside `back-end/`:

- `npm start` runs the server without restarting it when files change

### Code style

The team's style is defined in `.prettierrc` at the root of the repository (single quotes, no semicolons, 2-space indentation), and ESLint's rules are in `front-end/eslint.config.js`.

To set up Visual Studio Code:

1. Install the **ESLint** and **Prettier - Code formatter** extensions.
2. Open Settings, search for **Format on Save** and turn it on.
3. Set **Prettier - Code formatter** as the default formatter (search Settings for **Default Formatter**).

Before opening a pull request, run `npm run lint` and `npm run build` inside `front-end/` and `npm test` inside `back-end/`, and fix any problems they report.

### Data

All of the app's data comes from the Express back-end in `back-end/`, and the front-end loads everything through `front-end/src/data/api.js`.

The back-end stores its data in a MongoDB Atlas database using mongoose, with one model per kind of data in `back-end/models/`. Data now persists: anything you save, such as a bank connection, report sections or share links, is still there after the back-end restarts. A renter's own data (their bank connection, report and share links) needs a logged-in account, so log in as the demo user or sign up first.

The JSON files in `back-end/data/` are the starting data that `npm run seed` loads into the database.

Static files are served from `back-end/public/` at http://localhost:3000/static/ (for example, http://localhost:3000/static/about.txt).

## Additional documents

- [UX-DESIGN.md](./UX-DESIGN.md): app map, wireframes and clickable prototype
- [CONTRIBUTING.md](./CONTRIBUTING.md): how to contribute to this project
- [Project board](https://github.com/orgs/agile-students-fall2026/projects/69): Product Backlog, Sprint Backlogs and Task Boards
