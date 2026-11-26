# QuickKart 🛒

**QuickKart** is a production-grade, full-stack MERN luxury e-commerce platform featuring cryptographic 6-digit email OTP verification, passwordless email login, multi-channel payment gateways (Razorpay & COD), a complete last-mile **Delivery Partner Logistics System** with ₹50 driver income per order and doorstep OTP handoff, interactive analytics dashboards, order tracking with PDF tax invoices, dual light/dark themes, and native Gmail SMTP delivery.

---

## 🌟 Key Features

### 🚚 Delivery Partner Logistics System & Driver Income Engine
- **Role-Based Fleet Separation**: Dedicated `delivery_partner` role with strict backend route protection preventing unauthorized access to customer or admin capabilities.
- **Dedicated Partner Portal**:
  - Direct login at `/delivery/login` and agent registration at `/delivery/register`.
  - Smart automatic redirect: delivery partners signing in from the main login modal are routed directly to `/delivery/dashboard`.
- **Live Duty Control (Online / Offline)**:
  - Fluid slider toggle switch with micro-animations (pulsing ripple, sliding knob, and live duty status indicators).
  - Two-way real-time state synchronization across top navigation bar and dashboard hero card.
  - Active run safety lock preventing going offline during an active doorstep transit.
- **Driver Income Engine (₹50 / Delivery)**:
  - Guaranteed ₹50 delivery charge payout credited to the driver wallet upon every successful customer OTP verification.
  - Real-time earnings tracking on the dashboard (Today's Earnings and Lifetime Earnings).
  - Payout indicators on order cards and detailed financial breakdowns.
- **Doorstep 6-Digit Delivery OTP Verification**:
  - When an order transitions to *Out for Delivery*, a secure cryptographic 6-digit OTP is automatically generated and emailed to the customer.
  - Delivery partner verifies the customer OTP at the doorstep before package handoff, eliminating fraudulent fulfillment claims.
- **Fleet Notification Center**:
  - Real-time alert notifications for new shipments, pickups, and dispatches.
  - Dynamic unread badge counter that automatically clears when opening the drawer or clicking *Mark all read*.
  - Click-through navigation directly to assigned order details.
- **Admin Fleet Management**:
  - Centralized fleet control at `/admin/delivery-partners`.
  - Approve pending agent registrations, view live duty status, track completed/failed runs, and assign orders based on real-time availability.

### 🔐 Account Security & Cryptographic OTP Verification
- **6-Digit Registration OTP**: Enforces email verification via cryptographic 6-digit OTP before account activation.
- **Passwordless Email OTP Login**: Sign in securely without a password using an auto-tabbed 6-digit one-time code.
- **Secure Password Reset**: Multi-step verification with 6-digit reset codes and purpose-bound HMAC tokens.
- **Brute-Force & Replay Protection**:
  - Atomic single-use challenge consumption.
  - 5-minute expiration window (`OTP_TTL_MINUTES=5`).
  - 60-second cooldown timer preventing spam/flooding (`OTP_RESEND_COOLDOWN_SECONDS=60`).
  - Maximum attempt locking (5 attempts per challenge).
- **Sensitive Action Re-authentication**: Updating passwords or email addresses requires current password re-authentication and OTP verification on the proposed email.
- **Privacy Masking**: User emails are automatically masked (e.g. `m*******7@gmail.com`) across all verification and OTP screens.

### 🛍️ Customer Experience & Payments
- **Luxury UI & Dual Themes**: Obsidian luxury aesthetic with instant dark and light mode toggle (zero FOUC / theme flash on page refresh).
- **Multiple Payment Gateways**:
  - **Razorpay**: Instant online checkout supporting Credit/Debit Cards, UPI, Netbanking, and Wallets.
  - **Cash on Delivery (COD)**: Doorstep cash/UPI collection with automated driver collection instructions.
- **Product Catalog & Responsive Imagery**:
  - Real-time search, category filtering, price sorting, and responsive pagination.
  - Adaptive, responsive image galleries on product detail views.
- **Post-Delivery Product Reviews**:
  - Verified buyers can submit star ratings and detailed reviews on the *My Orders* page once an item is marked delivered.
- **Cart & Wishlist**: Persistent shopping cart and wishlist management with instant counter updates.
- **Order Management & PDF Invoices**: Real-time order tracking with downloadable PDF tax invoices generated via PDFKit.
- **Mobile Responsive**: Native-like mobile experience with responsive bottom navigation for both customer and delivery partner portals.

### 📊 Admin Management
- **Interactive Analytics & Trends**: 3-tab data visualization using Recharts (Revenue Area Charts, Monthly Sales Bar Charts, and Category Breakdowns).
- **Order Tracking & Dispatch**: Chronologically sorted orders with status badges, delivery partner assignment modals, and fulfillment workflow controls.
- **Product Management**: Create, edit, and delete products with automatic Cloudinary image uploading.
- **User Role Management**: Role-based access control protecting admin dashboards and APIs.

---

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite, Redux Toolkit, React Router v6, Tailwind CSS, Axios, React Hot Toast, Recharts, React Icons |
| **Backend** | Node.js, Express.js (v5), Mongoose (v9), JSON Web Tokens (JWT), bcryptjs, Crypto (HMAC SHA-256) |
| **Database** | MongoDB Atlas (with Mongoose connection pooling for serverless) |
| **Email Delivery** | Nodemailer with native Gmail SMTP (`service: 'gmail'`) & Google App Passwords |
| **Payments** | Razorpay SDK, Cash on Delivery (COD) Workflow |
| **Cloud Storage** | Cloudinary (Product & asset image hosting) |
| **Document Generation**| PDFKit |
| **Testing** | Node.js native test runner (`node --test`), automated auth, security, and logistics test suites |
| **Deployment** | Vercel (Frontend & Serverless Backend) |

---

## 📁 Project Structure

```
E-Commerce/
├── backend/
│   ├── config/             # Database connection, email configuration, environment validation
│   ├── controllers/        # Auth, product, cart, order, payment, delivery, and admin controllers
│   ├── middleware/         # JWT verification, admin authorization, delivery partner guards
│   ├── models/             # Mongoose schemas: User, DeliveryPartner, Product, Order, OtpChallenge
│   ├── routes/             # RESTful API route definitions (auth, products, orders, delivery, etc.)
│   ├── scripts/            # CLI utilities (legacy user migration, manual verification)
│   ├── tests/              # 26 automated end-to-end security, auth & delivery partner test cases
│   ├── utils/              # Email delivery service, OTP challenge generator, invoice builder
│   ├── vercel.json         # Vercel serverless deployment configuration
│   └── server.js           # Express application entrypoint
├── frontend/
│   ├── public/             # Static assets, favicon, QuickKart logo
│   ├── src/
│   │   ├── components/     # Navbar, DeliveryLayout, AdminLayout, DeliveryTimeline, AuthCard
│   │   ├── features/       # Redux Toolkit slices (authSlice, cartSlice, wishlistSlice)
│   │   ├── pages/          # Customer store pages, Admin panel, and Delivery partner screens:
│   │   │   ├── delivery/   # DeliveryDashboard, DeliveryOrders, DeliveryOrderDetail, DeliveryProfile, DeliveryRegister
│   │   │   ├── admin/      # AdminDashboard, AdminOrders, AdminDeliveryPartners, etc.
│   │   ├── services/       # Axios API client with silent background polling
│   │   └── utils/          # Toast helpers, email masking, theme evaluators
│   ├── index.html          # HTML template with synchronous inline theme evaluator
│   └── vercel.json         # SPA routing rewrites for Vercel
└── README.md
```

---

## ⚙️ Environment Variables

### Backend (`backend/.env`)

```env
# Server & Database
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/quickkart?retryWrites=true&w=majority
JWT_SECRET=your_jwt_secret_minimum_32_characters_long
FRONTEND_URL=http://localhost:5173

# Account Security & Cryptographic OTP
OTP_HASH_SECRET=your_dedicated_otp_hmac_secret_key_random_string
OTP_TTL_MINUTES=5
OTP_RESEND_COOLDOWN_SECONDS=60
OTP_MAX_ATTEMPTS=5

# Gmail SMTP Email Delivery
EMAIL_PROVIDER=smtp
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_16_character_google_app_password
EMAIL_FROM="QuickKart <your_email@gmail.com>"

# Payment Gateway (Razorpay)
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=your_razorpay_secret_key

# Image Storage (Cloudinary)
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

### Frontend (`frontend/.env`)

```env
VITE_API_URL=http://localhost:5000/api
VITE_RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
```

> **Security Note**: Never commit `.env` files to git. Example templates are provided in `backend/.env.example`.

---

## 📧 How to Set Up Gmail SMTP (Google App Password)

QuickKart sends emails directly through Gmail SMTP without requiring third-party accounts, organization names, or credit cards.

1. Go to your [Google Account Security Settings](https://myaccount.google.com/security).
2. Enable **2-Step Verification** (if not already enabled).
3. Search for **"App Passwords"** in the top search bar (or visit [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)).
4. Enter an app name (e.g. `QuickKart`) and click **Create**.
5. Copy the generated **16-character password** (e.g. `abcd efgh ijkl mnop`).
6. Set in `backend/.env`:
   ```env
   EMAIL_USER=your_gmail_address@gmail.com
   EMAIL_PASS=abcdefghijklmnop
   ```

---

## 🚀 Local Development Setup

### 1. Clone the repository
```bash
git clone https://github.com/YOUR_USERNAME/E-Commerce.git
cd E-Commerce
```

### 2. Configure and run Backend
```bash
cd backend
npm install
# Create backend/.env using backend/.env.example
npm start
```
*Backend runs on `http://localhost:5000`*

### 3. Configure and run Frontend
```bash
cd ../frontend
npm install
# Create frontend/.env with VITE_API_URL=http://localhost:5000/api
npm run dev
```
*Frontend runs on `http://localhost:5173`*

---

## 🧪 Automated Testing

The backend includes a comprehensive 26-test automated suite covering OTP challenges, expiration, replay attacks, authentication middleware, delivery partner logistics workflows, and email mock dispatch.

Run the test suite:
```bash
cd backend
npm test
```

Expected output:
```text
ℹ tests 26
ℹ suites 7
ℹ pass 26
ℹ fail 0
```

---

## 🌐 Production Deployment

### Deploying Backend to Vercel
1. Go to [Vercel Dashboard](https://vercel.com/dashboard) -> **Add New...** -> **Project**.
2. Import your `E-Commerce` repository.
3. In **Root Directory**, select `backend`.
4. Add all environment variables from `backend/.env` (`MONGO_URI`, `JWT_SECRET`, `EMAIL_USER`, `EMAIL_PASS`, etc.).
5. Click **Deploy**. Your API URL will be: `https://your-backend.vercel.app/api`.

### Deploying Frontend to Vercel
1. In Vercel, click **Add New...** -> **Project**.
2. Import the same repository and set **Root Directory** to `frontend`.
3. Under **Environment Variables**, add:
   - `VITE_API_URL` = `https://your-backend.vercel.app/api`
   - `VITE_RAZORPAY_KEY_ID` = `your_razorpay_key_id`
4. Click **Deploy**.

---

## 🛡️ API Endpoints Summary

### Authentication & Account Security
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/auth/register` | Register new user & issue 6-digit email OTP | Public |
| `POST` | `/api/auth/verify-email` | Verify registration OTP & activate account | Public |
| `POST` | `/api/auth/login` | Password login with unverified account guard | Public |
| `POST` | `/api/auth/otp-login/request` | Request passwordless 6-digit login OTP | Public |
| `POST` | `/api/auth/otp-login/verify` | Verify login OTP and issue JWT access token | Public |
| `POST` | `/api/auth/forgot-password` | Request password reset OTP | Public |
| `POST` | `/api/auth/verify-reset-otp` | Verify reset OTP & issue password-reset token | Public |
| `POST` | `/api/auth/reset-password` | Reset password using reset token | Public |
| `POST` | `/api/auth/resend-otp` | Resend verification OTP (enforces 60s cooldown) | Public |
| `GET` | `/api/auth/profile` | Get current user profile | Private |
| `PUT` | `/api/auth/profile` | Update profile information | Private |
| `POST` | `/api/auth/change-password` | Change password (requires current password) | Private |

### Delivery Partner Fleet & Logistics
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/delivery/register` | Register delivery agent (creates pending account) | Public |
| `POST` | `/api/delivery/login` | Delivery partner authentication | Public |
| `GET` | `/api/delivery/profile` | Get partner credentials, vehicle & earnings | Delivery Partner |
| `PUT` | `/api/delivery/profile` | Update partner vehicle and contact details | Delivery Partner |
| `PATCH/PUT` | `/api/delivery/status` | Toggle live duty availability (online / offline) | Delivery Partner |
| `GET` | `/api/delivery/stats` | Delivery KPIs, today's & lifetime driver earnings | Delivery Partner |
| `GET` | `/api/delivery/orders` | Get assigned shipment queue by status tab | Delivery Partner |
| `GET` | `/api/delivery/orders/:id` | Get shipment details, items & navigation route | Delivery Partner |
| `POST` | `/api/delivery/orders/:id/accept` | Accept shipment assignment | Delivery Partner |
| `POST` | `/api/delivery/orders/:id/pickup` | Confirm hub package pickup | Delivery Partner |
| `POST` | `/api/delivery/orders/:id/start` | Depart for delivery & issue customer OTP | Delivery Partner |
| `POST` | `/api/delivery/orders/:id/verify-delivery` | Verify doorstep OTP, complete delivery & credit ₹50 | Delivery Partner |
| `POST` | `/api/delivery/orders/:id/fail` | Mark delivery attempt failed with reason & notes | Delivery Partner |
| `GET` | `/api/delivery/notifications` | Get fleet notifications and dispatch alerts | Delivery Partner |
| `PUT` | `/api/delivery/notifications/read-all`| Mark all fleet notifications as read | Delivery Partner |
| `PUT` | `/api/delivery/notifications/:id/read` | Mark individual notification as read | Delivery Partner |

### Products, Cart, Orders & Admin
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `GET` | `/api/products` | Get products with search, filter, and pagination | Public |
| `GET` | `/api/products/:id` | Get product details & reviews | Public |
| `POST` | `/api/products` | Create product (with Cloudinary image) | Admin |
| `POST` | `/api/products/:id/reviews` | Submit product review & rating for delivered item | Private |
| `GET` | `/api/cart` | Get user shopping cart | Private |
| `POST` | `/api/cart` | Add/update cart items | Private |
| `GET` | `/api/wishlist` | Get user wishlist | Private |
| `POST` | `/api/orders` | Create order (Razorpay or COD) | Private |
| `GET` | `/api/orders/:id/invoice` | Download PDF tax invoice | Private |
| `GET` | `/api/admin/dashboard` | Revenue metrics, orders & product totals | Admin |
| `GET` | `/api/admin/orders` | Chronologically sorted customer orders | Admin |
| `GET` | `/api/admin/delivery-partners` | List fleet agents with status filter & stats | Admin |
| `PUT` | `/api/admin/delivery-partners/:id/status` | Approve, activate, suspend or reject partner | Admin |
| `POST` | `/api/admin/orders/:id/assign-delivery` | Assign shipment to delivery agent | Admin |

---

## 📄 License

This project is licensed under the **ISC License**.
