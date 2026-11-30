const axios = require('axios');
const HOST_URL = process.env.HOST_URL || 'http://localhost:5000';
const API_URL = `${HOST_URL}/api/auth`;

async function testAuth() {
    try {
        const testUser = {
            username: `testuser_${Date.now()}`,
            email: `test_${Date.now()}@example.com`,
            password: 'password123'
        };

        console.log('1. Testing Registration...');
        const registerRes = await axios.post(`${API_URL}/register`, testUser);
        console.log('Registration Success:', registerRes.status === 200);
        console.log('Token received:', !!registerRes.data.token);
        console.log('User received:', registerRes.data.user);

        const token = registerRes.data.token;

        console.log('\n2. Testing Login...');
        const loginRes = await axios.post(`${API_URL}/login`, {
            email: testUser.email,
            password: testUser.password
        });
        console.log('Login Success:', loginRes.status === 200);
        console.log('Token received:', !!loginRes.data.token);
        console.log('User received:', loginRes.data.user);

        console.log('\n3. Testing Token Verification (Get User)...');
        try {
            const userRes = await axios.get(`${API_URL}/user`, {
                headers: { 'x-auth-token': token }
            });
            console.log('Get User Success:', userRes.status === 200);
            console.log('User ID from token:', userRes.data._id);
        } catch (err) {
            console.error('Get User Failed:', err.response ? err.response.data : err.message);
        }

        // 4. Test Task Creation
        console.log('\n4. Testing Task Creation...');
        const taskRes = await axios.post(`${HOST_URL}/api/tasks`, {
            text: 'Test Task',
            category: 'General'
        }, { headers: { 'x-auth-token': token } });
        console.log('Task Created:', taskRes.status === 200);
        console.log('Task Object:', taskRes.data);

    } catch (err) {
        console.error('Test Failed:', err.response ? err.response.data : err.message);
    }
}

testAuth();
