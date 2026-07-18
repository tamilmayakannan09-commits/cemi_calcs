// ═══════════════════════════════════════════════════════════
//  ChemCalc OTP Server
//  Sends real OTP SMS via Fast2SMS and serves static files
// ═══════════════════════════════════════════════════════════

const express = require('express');
const cors = require('cors');
const axios = require('axios');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Fast2SMS API Key ───
// Get your FREE API key from: https://www.fast2sms.com/dev/apikey
// Set it as an environment variable or paste it below for testing
const FAST2SMS_API_KEY = process.env.FAST2SMS_API_KEY || 'YOUR_API_KEY_HERE';

// ─── Middleware ───
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// ─── In-memory OTP store ───
// Format: { "9876543210": { otp: "123456", expiresAt: timestamp, attempts: 0 } }
const otpStore = new Map();

// OTP config
const OTP_LENGTH = 6;
const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ATTEMPTS = 5;
const COOLDOWN_MS = 30 * 1000; // 30 seconds between resends

// ─── Generate random OTP ───
function generateOTP() {
    const min = Math.pow(10, OTP_LENGTH - 1);
    const max = Math.pow(10, OTP_LENGTH) - 1;
    return String(Math.floor(min + Math.random() * (max - min + 1)));
}

// ─── API: Send OTP ───
app.post('/api/send-otp', async (req, res) => {
    try {
        const { phone } = req.body;

        // Validate phone number
        if (!phone || !/^\d{10}$/.test(phone)) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a valid 10-digit mobile number'
            });
        }

        // Check cooldown (prevent spam)
        const existing = otpStore.get(phone);
        if (existing && existing.lastSentAt) {
            const elapsed = Date.now() - existing.lastSentAt;
            if (elapsed < COOLDOWN_MS) {
                const waitSec = Math.ceil((COOLDOWN_MS - elapsed) / 1000);
                return res.status(429).json({
                    success: false,
                    message: `Please wait ${waitSec} seconds before requesting a new OTP`
                });
            }
        }

        // Generate OTP
        const otp = generateOTP();

        // Send via Fast2SMS
        if (FAST2SMS_API_KEY === 'YOUR_API_KEY_HERE') {
            return res.status(500).json({
                success: false,
                message: 'Fast2SMS API key not configured. Set FAST2SMS_API_KEY environment variable.'
            });
        }

        const smsResponse = await axios.post('https://www.fast2sms.com/dev/bulkV2', {
            route: 'otp',
            variables_values: otp,
            numbers: phone
        }, {
            headers: {
                'authorization': FAST2SMS_API_KEY,
                'Content-Type': 'application/json'
            }
        });

        if (smsResponse.data && smsResponse.data.return === true) {
            // Store OTP
            otpStore.set(phone, {
                otp,
                expiresAt: Date.now() + OTP_EXPIRY_MS,
                attempts: 0,
                lastSentAt: Date.now()
            });

            console.log(`✅ OTP sent to ${phone.slice(0, 2)}****${phone.slice(6)}`);

            return res.json({
                success: true,
                message: 'OTP sent successfully to your mobile number'
            });
        } else {
            console.error('Fast2SMS error:', smsResponse.data);
            return res.status(500).json({
                success: false,
                message: smsResponse.data?.message || 'Failed to send OTP. Please try again.'
            });
        }

    } catch (error) {
        console.error('Send OTP error:', error.response?.data || error.message);

        // Handle specific Fast2SMS errors
        const errMsg = error.response?.data?.message || 'Failed to send OTP. Please try again.';
        return res.status(500).json({
            success: false,
            message: errMsg
        });
    }
});

// ─── API: Verify OTP ───
app.post('/api/verify-otp', (req, res) => {
    try {
        const { phone, otp } = req.body;

        // Validate inputs
        if (!phone || !/^\d{10}$/.test(phone)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid phone number'
            });
        }
        if (!otp || !/^\d{6}$/.test(otp)) {
            return res.status(400).json({
                success: false,
                message: 'Please enter a valid 6-digit OTP'
            });
        }

        // Check if OTP exists
        const stored = otpStore.get(phone);
        if (!stored) {
            return res.status(400).json({
                success: false,
                message: 'No OTP found. Please request a new OTP.'
            });
        }

        // Check expiry
        if (Date.now() > stored.expiresAt) {
            otpStore.delete(phone);
            return res.status(400).json({
                success: false,
                message: 'OTP has expired. Please request a new one.'
            });
        }

        // Check max attempts
        if (stored.attempts >= MAX_ATTEMPTS) {
            otpStore.delete(phone);
            return res.status(400).json({
                success: false,
                message: 'Too many failed attempts. Please request a new OTP.'
            });
        }

        // Verify OTP
        if (otp === stored.otp) {
            // Success – remove OTP
            otpStore.delete(phone);
            console.log(`✅ OTP verified for ${phone.slice(0, 2)}****${phone.slice(6)}`);

            return res.json({
                success: true,
                message: 'OTP verified successfully!'
            });
        } else {
            // Wrong OTP – increment attempts
            stored.attempts++;
            const remaining = MAX_ATTEMPTS - stored.attempts;

            return res.status(400).json({
                success: false,
                message: `Invalid OTP. ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.`
            });
        }

    } catch (error) {
        console.error('Verify OTP error:', error.message);
        return res.status(500).json({
            success: false,
            message: 'Verification failed. Please try again.'
        });
    }
});

// ─── Cleanup expired OTPs every 10 minutes ───
setInterval(() => {
    const now = Date.now();
    for (const [phone, data] of otpStore) {
        if (now > data.expiresAt) {
            otpStore.delete(phone);
        }
    }
}, 10 * 60 * 1000);

// ─── Start server ───
app.listen(PORT, () => {
    console.log('');
    console.log('  ⚗️  ChemCalc Server running at:');
    console.log(`  ➜  http://localhost:${PORT}`);
    console.log(`  ➜  Login:  http://localhost:${PORT}/login.html`);
    console.log('');
    if (FAST2SMS_API_KEY === 'YOUR_API_KEY_HERE') {
        console.log('  ⚠️  WARNING: Fast2SMS API key not set!');
        console.log('  ➜  Get your free key: https://www.fast2sms.com/dev/apikey');
        console.log('  ➜  Then run: set FAST2SMS_API_KEY=your_key_here');
        console.log('');
    }
});
