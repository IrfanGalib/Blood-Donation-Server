const express = require("express");
const cors = require("cors");
require("dotenv").config();
const { MongoClient, ObjectId, ServerApiVersion } = require("mongodb");

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@firstmongdbproject.yank7ts.mongodb.net/?appName=FirstMongDBProject`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

let usersCollection;
let donationCollection;

async function run() {
  try {
    await client.connect();
    const db = client.db("bloodDonation");

    usersCollection = db.collection("users");
    donationCollection = db.collection("donationRequests");

    console.log("✅ MongoDB Connected");

    // CREATE USER
    app.post("/users", async (req, res) => {
      const user = req.body;

      const exists = await usersCollection.findOne({ email: user.email });
      if (exists) {
        return res.send({ message: "User already exists" });
      }

      user.role = "donor";
      user.status = "active";
      user.createdAt = new Date();

      const result = await usersCollection.insertOne(user);
      res.send(result);
    });

    // GET USER ROLE
    app.get("/users/role/:email", async (req, res) => {
      const email = req.params.email;
      const user = await usersCollection.findOne(
        { email },
        { projection: { role: 1, status: 1, name: 1, email: 1 } }
      );
      res.send(user);
    });

    // GET ALL USERS
    app.get("/users", async (req, res) => {
      const users = await usersCollection.find().toArray();
      res.send(users);
    });

    // CREATE DONATION REQUEST
    app.post("/donation-requests", async (req, res) => {
      const request = req.body;
      request.createdAt = new Date();
      const result = await donationCollection.insertOne(request);
      res.send(result);
    });

    // DONOR REQUESTS
    app.get("/my-donation-requests/:email", async (req, res) => {
      const email = req.params.email;
      const result = await donationCollection
        .find({ requesterEmail: email })
        .sort({ createdAt: -1 })
        .toArray();
      res.send(result);
    });

    // DASHBOARD STATS
    app.get("/dashboard-stats", async (req, res) => {
      const totalUsers = await usersCollection.countDocuments();
      const totalRequests = await donationCollection.countDocuments();

      res.send({
        totalUsers,
        totalRequests,
        totalFunds: 0,
      });
    });
  } catch (error) {
    console.error("❌ Server Error:", error);
  }
}

// SEARCH DONORS
app.get("/search-donors", async (req, res) => {
  const { bloodGroup, district, upazila } = req.query;

  const query = {
    role: "donor",
    status: "active",
  };

  if (bloodGroup) query.bloodGroup = bloodGroup;
  if (district) query.district = district;
  if (upazila) query.upazila = upazila;

  const donors = await usersCollection
    .find(query, {
      projection: {
        name: 1,
        email: 1,
        avatar: 1,
        bloodGroup: 1,
        district: 1,
        upazila: 1,
      },
    })
    .toArray();

  res.send(donors);
});

// GET SINGLE DONATION REQUEST
app.get("/donation-requests/:id", async (req, res) => {
  const id = req.params.id;
  const result = await donationCollection.findOne({ _id: new ObjectId(id) });
  res.send(result);
});

// CONFIRM DONATION
app.patch("/donation-requests/confirm/:id", async (req, res) => {
  const id = req.params.id;
  const donor = req.body;

  const updateDoc = {
    $set: {
      status: "inprogress",
      donorName: donor.name,
      donorEmail: donor.email,
    },
  };

  const result = await donationCollection.updateOne(
    { _id: new ObjectId(id), status: "pending" },
    updateDoc
  );

  const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);

// Payment Intent
app.post("/create-payment-intent", async (req, res) => {
  const { price } = req.body;
  const amount = parseInt(price * 100); // Stripe uses cents
  const paymentIntent = await stripe.paymentIntents.create({
    amount: amount,
    currency: "usd",
    payment_method_types: ["card"],
  });
  res.send({ clientSecret: paymentIntent.client_secret });
});

// Save Fund
app.post("/funding", async (req, res) => {
  const fund = req.body;
  const result = await fundingCollection.insertOne(fund);
  res.send(result);
});

// Get All Funds
app.get("/funding", async (req, res) => {
  const result = await fundingCollection.find().sort({ date: -1 }).toArray();
  res.send(result);
});

  res.send(result);
});


run();

app.get("/", (req, res) => {
  res.send("🚀 Blood Donation Server Running");
});

app.listen(port, () => {
  console.log(`🚀 Server running on port ${port}`);
});
