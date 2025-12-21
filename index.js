const express = require("express");
const cors = require("cors");
require("dotenv").config();
const app = express();
const port = process.env.PORT || 5000;
const { ObjectId } = require("mongodb");


app.use(cors());
app.use(express.json());

const { MongoClient, ServerApiVersion } = require("mongodb");

const uri =
  "mongodb+srv://bloodDonation:SJKVDRyCbCu2rt6q@firstmongdbproject.yank7ts.mongodb.net/?appName=FirstMongDBProject";

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    await client.connect();

    const db = client.db("bloodDonation");
    const usersCollection = db.collection("users");

    // CREATE USER
    app.post("/users", async (req, res) => {
      const user = req.body;
      const exists = await usersCollection.findOne({ email: user.email });
      if (exists) {
        return res.send({ message: "User already exists" });
      }

      user.createdAt = new Date();
      const result = await usersCollection.insertOne(user);
      res.send(result);
    });


    app.get("/users/role/:email", async (req, res) => {

      const email = req.params.email;
      const result = await usersCollection.findOne({ email });
      res.send(result);
    });

    console.log("✅ MongoDB Connected");
  } catch (error) {
    console.error(error);
  }
}

// Dashboard Stats
app.get("/dashboard-stats", async (req, res) => {
  const totalUsers = await usersCollection.countDocuments();
  const totalRequests = await donationCollection.countDocuments();
  const totalFunds = 0;

  res.send({
    totalUsers,
    totalRequests,
    totalFunds,
  });
});

// Donor Recent Requests
app.get("/donation-requests", async (req, res) => {
  const email = req.query.email;
  const result = await donationCollection
    .find({ requesterEmail: email })
    .sort({ createdAt: -1 })
    .toArray();

  res.send(result);
});

// UPDATE USER PROFILE
app.patch("/users/:id", async (req, res) => {
  const id = req.params.id;
  const updateData = req.body;

  const result = await usersCollection.updateOne(
    { _id: new ObjectId(id) },
    { $set: updateData }
  );

  res.send(result);
});

const donationCollection = db.collection("donationRequests");

// CREATE
app.post("/donation-requests", async (req, res) => {
  const result = await donationCollection.insertOne(req.body);
  res.send(result);
});

// DONOR REQUESTS
app.get("/my-donation-requests/:email", async (req, res) => {
  const result = await donationCollection
    .find({ requesterEmail: req.params.email })
    .toArray();
  res.send(result);
});

// GET ALL USERS
app.get("/users", async (req, res) => {
  const result = await usersCollection.find().toArray();
  res.send(result);
});

// ADMIN UPDATE USER
app.patch("/users/admin/:id", async (req, res) => {
  const { id } = req.params;
  const data = req.body;

  const result = await usersCollection.updateOne(
    { _id: new ObjectId(id) },
    { $set: data }
  );
  res.send(result);
});

// GET ALL DONATION REQUESTS
app.get("/donation-requests", async (req, res) => {
  const result = await donationCollection.find().toArray();
  res.send(result);
});

// UPDATE DONATION STATUS
app.patch("/donation-requests/:id", async (req, res) => {
  const result = await donationCollection.updateOne(
    { _id: new ObjectId(req.params.id) },
    { $set: req.body }
  );
  res.send(result);
});


run();

app.get("/", (req, res) => {
  res.send("Server Running");
});

app.listen(port, () => {
  console.log(`🚀 Server running on port ${port}`);
});
