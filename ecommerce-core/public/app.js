document.addEventListener('DOMContentLoaded', fetchProducts);

async function fetchProducts() {
    try {
        // Assuming your backend is running locally on port 5000
        const response = await fetch('http://localhost:5000/api/products');
        const products = await response.json();
        const container = document.getElementById('product-list');

        products.forEach(product => {
            const card = document.createElement('div');
            card.className = 'card';
            card.innerHTML = `
                <h3>${product.name}</h3>
                <p>$${product.price}</p>
                <button onclick="addToCart('${product._id}')">Add to Cart</button>
            `;
            container.appendChild(card);
        });
    } catch (error) {
        console.error('Error fetching products:', error);
    }
}

function addToCart(id) {
    console.log(`Product ${id} added to cart structure.`);
    // Implement local storage cart logic here
}

async function loadProducts() {
    const response = await fetch('/api/products');
    const products = await response.json();
    const catalog = document.getElementById('catalog');
    
    catalog.innerHTML = products.map(product => `
        <div class="product-card">
            <h3>${product.name}</h3>
            <p class="price">$${product.price}</p>
            <button onclick="alert('Added to cart')">View Details</button>
        </div>
    `).join('');
}
loadProducts();

// Example: Modifying the login form behavior inside public/index.html
async function handleAuth(event) {
    event.preventDefault();
    const email = event.target.elements[0].value;
    const password = event.target.elements[1].value;

    const response = await fetch('/api/auth/access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
    });

    const data = await response.json();
    if(data.success) {
        localStorage.setItem('userId', data.userId); // Save state across local storage
        alert(`Access Granted. Authenticated as: ${data.name}`);
        toggleModal(false);
    } else {
        alert(data.message);
    }
}