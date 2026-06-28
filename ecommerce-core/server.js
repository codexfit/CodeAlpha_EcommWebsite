const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// --- MIDDLEWARE SYSTEM ---
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public'))); // Serves HTML files automatically

// --- MONGODB CONNECTION ENGINE ---
// Note: Ensure your local MongoDB instance runs on port 27017 or your specific custom port
const MONGO_URI='mongodb://admin:admin@ac-cgpqyoa-shard-00-00.i67abl3.mongodb.net:27017,ac-cgpqyoa-shard-00-01.i67abl3.mongodb.net:27017,ac-cgpqyoa-shard-00-02.i67abl3.mongodb.net:27017/ecommerce?ssl=true&replicaSet=atlas-3s77nt-shard-0&authSource=admin&appName=Cluster0'; 

mongoose.connect(MONGO_URI)
    .then(() => console.log('✔ Engine connected to MongoDB cluster successfully.'))
    .catch(err => console.error('✘ Database Connection Failure:', err));

// --- GLOBAL MODEL REGISTRATIONS ---
const User = require('./models/User');
const Cart = require('./models/Cart');
const Wishlist = require('./models/Wishlist');

// Explicitly register the Order Schema to prevent runtime MissingSchemaError compilation exceptions
const OrderSchema = new mongoose.Schema({
    userId: { type: String, required: true },
    orders: { type: Array, default: [] }
});
const Order = mongoose.models.Order || mongoose.model('Order', OrderSchema);


// --- REST API ENDPOINTS ---

// 1. Authentication Node: Register or Login User
app.post('/api/auth/access', async (req, res) => {
    const { name, email, password } = req.body; // Unpacks custom name variable input dynamically
    try {
        let user = await User.findOne({ email });
        if (!user) {
            // Instantiates custom user input string variables directly inside MongoDB
            user = new User({ name: name || 'Sovereign Client', email, password });
            await user.save();
        } else if (user.password !== password) {
            return res.status(401).json({ message: "Invalid cryptographic credentials." });
        }
        res.status(200).json({ success: true, userId: user._id, name: user.name, email: user.email });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 2. Auto-Guest Session Provisioning (Fixes Front-end Initialization Handshake)
app.post('/api/auth/guest', async (req, res) => {
    try {
        const timestamp = Date.now();
        const guestEmail = `guest_${timestamp}@luxe.com`;
        
        const guestUser = new User({
            name: `Guest_${timestamp}`,
            email: guestEmail,
            password: `guest_secure_pass_${timestamp}`
        });
        
        await guestUser.save();
        console.log(`✔ Guest Profile instantiated in MongoDB: ${guestUser._id}`);
        return res.status(200).json({ success: true, userId: guestUser._id });
    } catch (err) {
        console.error("✘ Guest User Generation Failed inside MongoDB:", err.message);
        return res.status(500).json({ success: false, error: err.message });
    }
});

// 3. Profile Access Routing
app.get('/api/user/:id', async (req, res) => {
    try {
        const user = await User.findById(req.params.id).select('-password');
        res.status(200).json(user);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 4. Persistent Cart: Add Item
app.post('/api/cart/add', async (req, res) => {
    const { userId, productId, name, price, image } = req.body;
    try {
        let cart = await Cart.findOne({ userId });
        if (!cart) {
            cart = new Cart({ userId, items: [{ productId, name, price, quantity: 1, image }] });
        } else {
            const itemIndex = cart.items.findIndex(item => item.productId === productId);
            if (itemIndex > -1) {
                cart.items[itemIndex].quantity += 1;
            } else {
                cart.items.push({ productId, name, price, quantity: 1, image });
            }
        }
        await cart.save();
        res.status(200).json({ success: true, cart });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 5. Persistent Cart: Get Allocation
app.get('/api/cart/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        let cart = await Cart.findOne({ userId: userId });
        if (!cart) {
            return res.status(200).json({ items: [] });
        }
        return res.status(200).json(cart);
    } catch (err) {
        console.error("Database read error during cart allocation query:", err.message);
        return res.status(500).json({ error: "Internal Server Error during data lookup." });
    }
});

// 6. Update Cart Item Quantity Dynamically (+ / - Toggles)
app.post('/api/cart/update-quantity', async (req, res) => {
    const { userId, productId, action } = req.body; // action: 'increment' or 'decrement'
    try {
        let cart = await Cart.findOne({ userId });
        if (!cart) return res.status(404).json({ success: false, message: "Cart not found" });

        const itemIndex = cart.items.findIndex(item => item.productId === productId);
        if (itemIndex > -1) {
            if (action === 'increment') {
                cart.items[itemIndex].quantity += 1;
            } else if (action === 'decrement') {
                cart.items[itemIndex].quantity -= 1;
                if (cart.items[itemIndex].quantity <= 0) {
                    cart.items.splice(itemIndex, 1); // Slice out completely if quantity hits zero
                }
            }
            await cart.save();
            return res.status(200).json({ success: true, cart });
        }
        return res.status(404).json({ success: false, message: "Item not present in cart layout" });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});

// 7. Remove Single Item From Cart Array Entirely
app.delete('/api/cart/remove', async (req, res) => {
    const { userId, productId } = req.body;
    try {
        let cart = await Cart.findOneAndUpdate(
            { userId },
            { $pull: { items: { productId } } },
            { new: true }
        );
        return res.status(200).json({ success: true, cart });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});

// 8. Persistent Wishlist: Add Item
app.post('/api/wishlist/add', async (req, res) => {
    const { userId, productId, name, price, image } = req.body;
    try {
        let wishlist = await Wishlist.findOne({ userId });
        if (!wishlist) {
            wishlist = new Wishlist({ userId, items: [{ productId, name, price, image }] });
        } else {
            const itemIndex = wishlist.items.findIndex(item => item.productId === productId);
            if (itemIndex === -1) {
                wishlist.items.push({ productId, name, price, image });
            }
        }
        await wishlist.save();
        res.status(200).json({ success: true, wishlist });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 9. Persistent Wishlist: Get Allocation
app.get('/api/wishlist/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        let wishlist = await Wishlist.findOne({ userId: userId });
        if (!wishlist) {
            return res.status(200).json({ items: [] });
        }
        return res.status(200).json(wishlist);
    } catch (err) {
        console.error("Database read error during wishlist allocation query:", err.message);
        return res.status(500).json({ error: "Internal Server Error during data lookup." });
    }
});

// 10. Move Wishlist Item into the Cart Pipeline
app.post('/api/wishlist/move-to-cart', async (req, res) => {
    const { userId, productId, name, price, image } = req.body;
    try {
        // Remove item from Wishlist document array
        await Wishlist.findOneAndUpdate(
            { userId },
            { $pull: { items: { productId } } }
        );

        // Inject item into Cart document array safely
        let cart = await Cart.findOne({ userId });
        if (!cart) {
            cart = new Cart({ userId, items: [{ productId, name, price, quantity: 1, image }] });
        } else {
            const itemIndex = cart.items.findIndex(item => item.productId === productId);
            if (itemIndex > -1) {
                cart.items[itemIndex].quantity += 1;
            } else {
                cart.items.push({ productId, name, price, quantity: 1, image });
            }
        }
        await cart.save();
        res.status(200).json({ success: true, message: "Successfully migrated item to cart layout." });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 11. Convert Active Cart to Order History (Buy Now Checkout Route)
app.post('/api/orders/checkout', async (req, res) => {
    const { userId } = req.body;
    try {
        const cart = await Cart.findOne({ userId });
        if (!cart || !cart.items || cart.items.length === 0) {
            return res.status(400).json({ success: false, message: "No items present in cart allocation to checkout." });
        }

        let orderRecord = await Order.findOne({ userId });
        if (!orderRecord) {
            orderRecord = new Order({ userId, orders: [] });
        }

        const newOrderBatch = {
            orderId: `ORD_${Date.now()}`,
            timestamp: new Date(),
            items: [...cart.items],
            totalPrice: cart.items.reduce((acc, item) => acc + (item.price * item.quantity), 0)
        };

        orderRecord.orders.unshift(newOrderBatch); // Add newest order to the top of history array
        await orderRecord.save();

        // Flush active shopping cart elements clear
        cart.items = [];
        await cart.save();

        return res.status(200).json({ success: true, order: newOrderBatch });
    } catch (err) {
        console.error("Critical Checkout Failure Exception Caught:", err.message);
        return res.status(500).json({ success: false, error: err.message });
    }
});

// 12. Get All Order History Ledgers for Sidebar View
app.get('/api/orders/:userId', async (req, res) => {
    try {
        const orderRecord = await Order.findOne({ userId: req.params.userId });
        return res.status(200).json(orderRecord || { orders: [] });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// 13. Purge Single Order Record or Clear All Entries completely
app.post('/api/orders/purge', async (req, res) => {
    const { userId, orderId, purgeAll } = req.body;
    try {
        let orderRecord = await Order.findOne({ userId });
        if (!orderRecord) return res.status(404).json({ success: false, message: "No history found." });

        if (purgeAll) {
            orderRecord.orders = []; // Purge all history arrays
        } else {
            orderRecord.orders = orderRecord.orders.filter(ord => ord.orderId !== orderId); // Filter single out
        }

        await orderRecord.save();
        return res.status(200).json({ success: true, orders: orderRecord.orders });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
});


// --- EXECUTE RUNTIME INSTANCE ---
app.listen(PORT, () => {
    console.log(`Server executing live operational parameters on port: ${PORT}`);
});