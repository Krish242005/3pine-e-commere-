import express from "express";
import { api } from "./store.js";
const app = express();
app.use("/api", api);
app.use(express.static("dist"));
app.get("/{*path}", (req, res) => res.sendFile("index.html", { root: "dist" }));
app.listen(process.env.PORT || 4173);
