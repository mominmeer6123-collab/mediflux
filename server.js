const express = require("express");
const mysql = require("mysql2");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cors = require("cors");
const bodyParser = require("body-parser");

const app = express();
app.use(cors());
app.use(bodyParser.json());

const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "",
  database: "pharmacy_db"
});

db.query(`CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100),
  email VARCHAR(100) UNIQUE,
  password VARCHAR(255)
)`);
db.query(`CREATE TABLE IF NOT EXISTS medicines (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100),
  stock INT DEFAULT 0,
  price DECIMAL(10,2)
)`);
db.query(`CREATE TABLE IF NOT EXISTS bills (
  id INT AUTO_INCREMENT PRIMARY KEY,
  date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  total DECIMAL(10,2)
)`);
db.query(`CREATE TABLE IF NOT EXISTS bill_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  bill_id INT,
  medicine_id INT,
  quantity INT,
  price DECIMAL(10,2)
)`);

app.post("/signup", async (req, res) => {
  const { name, email, password } = req.body;
  const hashed = await bcrypt.hash(password, 10);
  db.query("INSERT INTO users (name,email,password) VALUES (?,?,?)",
    [name, email, hashed],
    (err) => {
      if (err) return res.status(500).json({ error: "User exists" });
      res.json({ message: "Signup successful" });
    });
});

app.post("/login", (req, res) => {
  const { email, password } = req.body;
  db.query("SELECT * FROM users WHERE email=?", [email], async (err, results) => {
    if (err || results.length === 0) return res.status(400).json({ error: "User not found" });
    const user = results[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ error: "Wrong password" });
    const token = jwt.sign({ id: user.id }, "secret", { expiresIn: "1h" });
    res.json({ message: "Login success", token });
  });
});

app.get("/medicines", (req, res) => {
  db.query("SELECT * FROM medicines", (err, rows) => res.json(rows));
});

app.post("/medicines", (req, res) => {
  const { name, stock, price } = req.body;
  db.query("INSERT INTO medicines (name,stock,price) VALUES (?,?,?)",
    [name, stock, price],
    (err) => {
      if (err) return res.status(500).json({ error: err });
      res.json({ message: "Medicine added" });
    });
});

app.post("/bill", (req, res) => {
  const { items } = req.body;
  let total = 0;
  items.forEach(i => total += i.qty * i.price);
  db.query("INSERT INTO bills (total) VALUES (?)", [total], (err, result) => {
    if (err) return res.status(500).json({ error: err });
    const billId = result.insertId;
    items.forEach(i => {
      db.query("INSERT INTO bill_items (bill_id, medicine_id, quantity, price) VALUES (?,?,?,?)",
        [billId, i.id, i.qty, i.price]);
      db.query("UPDATE medicines SET stock = stock - ? WHERE id=?", [i.qty, i.id]);
    });
    res.json({ message: "Bill created", billId, total });
  });
});

app.listen(5000, () => console.log("✅ Backend running at http://localhost:5000"));
