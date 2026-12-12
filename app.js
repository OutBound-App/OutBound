import { sessionContext } from "./middleware.js";
import session from "express-session";
import MongoStore from 'connect-mongo';
import { dbConnection, client } from './config/mongoConnection.js';
import dotenv from 'dotenv';

const envPath = './.env' ; 
dotenv.config({ path: envPath });

import express from "express";
const app = express();
import configRoutes from "./routes/index.js";
import exphbs from "express-handlebars";

// TODO: Validate PORT and SESSION_SECRET; connect MongoDB before listening.
const port = process.env.PORT || 3000;
const sessionSecret = process.env.SESSION_SECRET || "change_this";

const db = await dbConnection();

app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: true }));
app.use("/public", express.static("public"));
app.use(
    session({
        name: "EventAuthState",
        secret: sessionSecret,
        resave: false,
        saveUninitialized: false,
        store: MongoStore.create({ client, dbName: db.databaseName }),
        cookie: {
            httpOnly: true,
            sameSite: 'lax',
            secure: 'auto',
            maxAge: 7 * 24 * 60 * 60 * 1000
        }
    }),
);
app.use(sessionContext);
app.engine('handlebars', exphbs.engine({
    defaultLayout: 'main',
    helpers: { eq: (a, b) => a === b }
}));
app.set("view engine", "handlebars");

configRoutes(app);

app.listen(port, () => {
    console.log(`We've now got a server!`);
    console.log(`Your routes will be running on http://localhost:${port}`);
});
