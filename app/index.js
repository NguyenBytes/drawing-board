import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { squares } from "./middleware/squares.js";

const app = express();
const [listenHost, listenPort] = (
	process.env.AWS_LAMBDA_HTTP_ENDPOINT || "0.0.0.0:3000"
).split(":");

// CloudFront includes PATCH in the method set required for POST, PUT and DELETE.
app.patch(/.*/, (_req, res) => res.sendStatus(403));

app.use(express.json());

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// GET / serves the drawing board's main HTML page.
app.get("/", (req, res) => {
	res.sendFile(path.join(__dirname, "frontend", "index.html"));
});

// Serve frontend assets, such as JavaScript and CSS, from the frontend directory.
app.use(express.static(path.join(__dirname, "frontend")));

// Route coordinate API requests: GET reads, POST/PUT update, and DELETE removes coordinates.
app.use("/api/squares", squares);

app.listen(Number(listenPort), listenHost, () => {
	console.log(`Server running at http://${listenHost}:${listenPort}`);
});
