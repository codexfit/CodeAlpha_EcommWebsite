const express = require('express');
const router = express.Router();
const Order = require('../models/Order');

// POST a new order
router.post('/', async (req, res) => {
    try {
        const { user, products, totalAmount } = req.body;
        const newOrder = new Order({ user, products, totalAmount });
        await newOrder.save();
        res.status(201).json(newOrder);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;