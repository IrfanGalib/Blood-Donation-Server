const express = require("express");
const cors = require("cors");
require("dotenv").config();
const { MongoClient, ObjectId, ServerApiVersion } = require("mongodb");
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY); // Initialize Stripe here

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
let fundingCollection; // Define this variable

async function run() {
  try {
    await client.connect();
    const db = client.db("bloodDonation");

    usersCollection = db.collection("users");
    donationCollection = db.collection("donationRequests");
    fundingCollection = db.collection("funding"); // Initialize collection

    console.log("✅ MongoDB Connected");

    //  USER ROUTES 
    app.post("/users", async (req, res) => {
      const user = req.body;
      const exists = await usersCollection.findOne({ email: user.email });
      if (exists) return res.send({ message: "User already exists" });

      user.role = "donor";
      user.status = "active";
      user.createdAt = new Date();
      const result = await usersCollection.insertOne(user);
      res.send(result);
    });

    app.get("/users/role/:email", async (req, res) => {
      const email = req.params.email;
      const user = await usersCollection.findOne({ email });
      res.send(user);
    });

    app.get("/users", async (req, res) => {
      const users = await usersCollection.find().toArray();
      res.send(users);
    });

    // SEARCH ROUTE
    app.get("/search-donors", async (req, res) => {
      const { bloodGroup, district, upazila } = req.query;
      const query = { role: "donor", status: "active" };
      if (bloodGroup) query.bloodGroup = bloodGroup;
      if (district) query.district = district;
      if (upazila) query.upazila = upazila;

      const donors = await usersCollection.find(query).toArray();
      res.send(donors);
    });

    // DONATION REQUEST ROUTES
    app.post("/donation-requests", async (req, res) => {
      const request = req.body;
      request.createdAt = new Date();
      const result = await donationCollection.insertOne(request);
      res.send(result);
    });

    app.get("/my-donation-requests/:email", async (req, res) => {
      const email = req.params.email;
      const result = await donationCollection
        .find({ requesterEmail: email })
        .sort({ createdAt: -1 })
        .toArray();
      res.send(result);
    });

    app.get("/donation-requests/:id", async (req, res) => {
      const id = req.params.id;
      const result = await donationCollection.findOne({ _id: new ObjectId(id) });
      res.send(result);
    });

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
      res.send(result);
    });

    // STRIPE & FUNDING ROUTES
    app.post("/create-payment-intent", async (req, res) => {
      const { price } = req.body;
      if (!price) return res.status(400).send({ message: "Price is required" });
      
      const amount = parseInt(price * 100); 
      const paymentIntent = await stripe.paymentIntents.create({
        amount: amount,
        currency: "usd",
        payment_method_types: ["card"],
      });
      res.send({ clientSecret: paymentIntent.client_secret });
    });

    app.post("/funding", async (req, res) => {
      const fund = req.body;
      const result = await fundingCollection.insertOne(fund);
      res.send(result);
    });

    app.get("/funding", async (req, res) => {
      const result = await fundingCollection.find().sort({ date: -1 }).toArray();
      res.send(result);
    });

    //  DASHBOARD STATS
    app.get("/dashboard-stats", async (req, res) => {
      const totalUsers = await usersCollection.countDocuments();
      const totalRequests = await donationCollection.countDocuments();
      
      // Calculate real total funds using aggregation
      const stats = await fundingCollection.aggregate([
        { $group: { _id: null, totalFunds: { $sum: "$amount" } } }
      ]).toArray();
      
      const totalFunds = stats[0]?.totalFunds || 0;

      res.send({
        totalUsers,
        totalRequests,
        totalFunds,
      });
    });

  } catch (error) {
    console.error("❌ Server Error:", error);
  }
}

run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("🚀 Blood Donation Server Running");
});

app.listen(port, () => {
  console.log(`🚀 Server running on port ${port}`);
});