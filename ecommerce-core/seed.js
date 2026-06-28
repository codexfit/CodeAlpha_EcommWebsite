const mongoose = require('mongoose');
const Product = require('./models/Product');
require('dotenv').config();

const products = [
    { name: "Italian Cashmere Crewneck", price: 850, stock: 12 },
    { name: "Wool-Blend Tailored Trousers", price: 550, stock: 8 },
    { name: "Suede Leather Loafers", price: 720, stock: 5 },
    { name: "Full-Grain Leather Briefcase", price: 1200, stock: 3 },
    { name: "Technical Wool Overcoat", price: 1800, stock: 4 }
];

mongoose.connect(process.env.MONGO_URI, { family: 4 })
    .then(async () => {
        const operations = products.map(product => ({
            updateOne: {
                filter: { name: product.name }, // Identify by name
                update: { $set: product },      // Update the fields
                upsert: true                    // Insert if it doesn't exist
            }
        }));
        
        await Product.bulkWrite(operations);
        console.log("Catalog synchronized.");
        process.exit();
    });