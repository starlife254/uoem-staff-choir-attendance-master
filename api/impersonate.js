export default async function handler(req, res) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { email, admin_token } = req.body;

    if (!email || !admin_token) {
      return res.status(400).json({ error: 'Email and admin token are required.' });
    }

    // Use hardcoded fallbacks just in case Vercel env vars are being stubborn
    const SUPABASE_URL = process.env.SUPABASE_URL || 'https://skrvassehezrynudbahn.supabase.co';
    const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE; 

    if (!SERVICE_ROLE) {
      return res.status(500).json({ error: 'Server configuration error: Missing SERVICE_ROLE key in Vercel.' });
    }

    // 1. Verify the caller is the Super Admin
    const verifyRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        'apikey': SERVICE_ROLE,
        'Authorization': `Bearer ${admin_token}`
      }
    });

    if (!verifyRes.ok) {
      return res.status(401).json({ error: 'Invalid admin token' });
    }

    const adminUser = await verifyRes.json();
    
    // Ensure this matches the admin email you are logged in with
    if (adminUser.email !== 'mwangi.bonface@embuni.ac.ke') {
      return res.status(403).json({ error: 'Only the authorized administrator can use impersonation.' });
    }

    // 2. Generate the Magic Link using the Service Role
    const linkRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/generate_link`, {
      method: 'POST',
      headers: {
        'apikey': SERVICE_ROLE,
        'Authorization': `Bearer ${SERVICE_ROLE}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        type: 'magiclink',
        email: email,
        options: {
          // Ensure this matches your live Vercel URL exactly
          redirect_to: 'https://uoem-staff-choir-attendance-master.vercel.app/member/dashboard.html'
        }
      })
    });

    const linkData = await linkRes.json();

    if (!linkRes.ok) {
      throw new Error(linkData.msg || 'Failed to generate magic link');
    }

    // 3. Return the link to the frontend
    return res.status(200).json({ link: linkData.properties.action_link });

  } catch (error) {
    console.error('Impersonation error:', error);
    return res.status(500).json({ error: error.message });
  }
}