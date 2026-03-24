import { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import toast from 'react-hot-toast';
import { Activity, Eye, EyeOff } from 'lucide-react';

export default function Signup() {
  const [form, setForm]       = useState({ name:'', email:'', password:'' });
  const [loading,  setLoading]  = useState(false);
  const [showPass, setShowPass] = useState(false);
  const { login } = useAuth();
  const navigate  = useNavigate();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim())      { toast.error('Name is required'); return; }
    if (!form.email.trim())     { toast.error('Email is required'); return; }
    if (form.password.length<6) { toast.error('Password min 6 chars'); return; }
    setLoading(true);
    try {
      const { data } = await api.post<any>('/auth/register', form);
      login(data.user, data.token);
      toast.success('Viewer account created successfully!');
      navigate('/dashboard');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Registration failed');
    } finally { setLoading(false); }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: '#eef5fb',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
      fontFamily: "'DM Sans', sans-serif",
      position: 'relative',
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,700;1,9..40,400&display=swap');
        * { box-sizing: border-box; }

        @keyframes cardIn {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        .su-card { animation: cardIn 0.5s cubic-bezier(0.16,1,0.3,1) both; }

        .su-input {
          width: 100%; padding: 11px 14px;
          border: 1.5px solid rgba(37,99,168,0.20);
          border-radius: 8px; font-size: 14px;
          font-family: 'DM Sans', sans-serif;
          background: #fafcff; color: #071628;
          box-sizing: border-box;
          transition: border-color 0.2s, box-shadow 0.2s;
          outline: none;
        }
        .su-input:focus {
          border-color: #2563a8;
          box-shadow: 0 0 0 3px rgba(37,99,168,0.10);
          background: #fff;
        }
        .su-input::placeholder { color: rgba(37,99,168,0.35); }

        .su-submit {
          width: 100%; padding: 13px;
          background: linear-gradient(135deg, #0f2545, #2563a8);
          color: #fff; border: none; border-radius: 8px;
          font-size: 15px; font-weight: 500;
          font-family: 'DM Sans', sans-serif;
          cursor: pointer; letter-spacing: 0.1px;
          box-shadow: 0 4px 16px rgba(15,37,69,0.24);
          transition: opacity 0.2s, transform 0.18s, box-shadow 0.2s;
          margin-top: 4px;
        }
        .su-submit:hover:not(:disabled) {
          opacity: 0.90;
          transform: translateY(-1px);
          box-shadow: 0 8px 24px rgba(15,37,69,0.32);
        }
        .su-submit:disabled { opacity: 0.55; cursor: not-allowed; }

        .su-eye {
          position: absolute; right: 13px; top: 50%;
          transform: translateY(-50%);
          background: none; border: none; cursor: pointer;
          color: rgba(37,99,168,0.40); display: flex; padding: 0;
          transition: color 0.2s;
        }
        .su-eye:hover { color: #2563a8; }

        .su-back {
          display: inline-flex; align-items: center; gap: 6px;
          color: #2563a8; font-size: 13px; text-decoration: none;
          font-weight: 500; transition: color 0.2s; margin-bottom: 24px;
          font-family: 'DM Sans', sans-serif;
        }
        .su-back:hover { color: #0f2545; }

        .su-label {
          display: block; font-size: 11px; font-weight: 500;
          color: #2d4f72; margin-bottom: 7px;
          letter-spacing: 0.6px; text-transform: uppercase;
          font-family: 'DM Sans', sans-serif;
        }

        .su-login-link {
          color: #2563a8; font-weight: 500; text-decoration: none;
          transition: color 0.2s; font-family: 'DM Sans', sans-serif;
        }
        .su-login-link:hover { color: #0f2545; }
      `}</style>

      {/* Corner glow decorations */}
      <div style={{ position:'fixed', top:0, right:0, width:360, height:360, background:'radial-gradient(circle at top right, rgba(37,99,168,0.09) 0%, transparent 65%)', pointerEvents:'none' }}/>
      <div style={{ position:'fixed', bottom:0, left:0, width:300, height:300, background:'radial-gradient(circle at bottom left, rgba(59,130,196,0.07) 0%, transparent 65%)', pointerEvents:'none' }}/>
      {/* Dot grid */}
      <div style={{ position:'fixed', inset:0, backgroundImage:'radial-gradient(circle, rgba(37,99,168,0.07) 1px, transparent 1px)', backgroundSize:'28px 28px', pointerEvents:'none' }}/>

      <div style={{ width:'100%', maxWidth:420, position:'relative', zIndex:1 }}>

        <a href="/" className="su-back">← Back to Home</a>

        <div className="su-card" style={{
          background: '#ffffff',
          borderRadius: 20,
          border: '1px solid rgba(37,99,168,0.13)',
          boxShadow: '0 8px 40px rgba(15,37,69,0.10), 0 1px 0 rgba(255,255,255,0.9) inset',
          padding: '44px 40px',
        }}>

          {/* Brand */}
          <div style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:10, marginBottom:32 }}>
            <div style={{ width:36, height:36, background:'linear-gradient(135deg, #0f2545, #2563a8)', borderRadius:10, display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 4px 12px rgba(15,37,69,0.25)' }}>
              <Activity size={18} color="#daeaf8"/>
            </div>
            <span style={{ fontSize:20, fontWeight:400, color:'#071628', letterSpacing:'-0.2px', fontFamily:'DM Serif Display, serif' }}>
              HAMS
            </span>
          </div>

          {/* Gold rule accent */}
          <div style={{ width:40, height:2, background:'linear-gradient(90deg, #c8973a, transparent)', borderRadius:2, margin:'0 auto 28px' }}/>

          {/* Heading */}
          <div style={{ textAlign:'center', marginBottom:32 }}>
            <h1 style={{ fontFamily:'DM Serif Display, serif', fontSize:26, fontWeight:400, color:'#071628', margin:'0 0 8px', letterSpacing:'-0.3px', fontStyle:'italic' }}>
              Create an account
            </h1>
            <p style={{ fontSize:14, margin:0, color:'#7aaac8', lineHeight:1.6, fontFamily:'DM Sans, sans-serif', fontWeight:300 }}>
              Sign up as a viewer to browse assets
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display:'flex', flexDirection:'column', gap:18 }}>

            <div>
              <label className="su-label">Full Name</label>
              <input
                className="su-input"
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                required
                placeholder="Dr. John Smith"
              />
            </div>

            <div>
              <label className="su-label">Email Address</label>
              <input
                className="su-input"
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                required
                placeholder="you@hospital.com"
              />
            </div>

            <div>
              <label className="su-label">Password</label>
              <div style={{ position:'relative' }}>
                <input
                  className="su-input"
                  type={showPass ? 'text' : 'password'}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  required
                  placeholder="Min. 6 characters"
                  style={{ paddingRight: 44 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="su-eye"
                >
                  {showPass ? <EyeOff size={17}/> : <Eye size={17}/>}
                </button>
              </div>
            </div>

            {/* Viewer role note */}
            <div style={{ padding:'10px 14px', background:'#eef5fb', borderRadius:8, border:'1px solid rgba(37,99,168,0.13)' }}>
              <p style={{ fontSize:12, margin:0, color:'#7aaac8', lineHeight:1.55, fontFamily:'DM Sans, sans-serif', fontWeight:300 }}>
                This creates a <strong style={{ color:'#0f2545', fontWeight:500 }}>Viewer</strong> account with read-only access. Manager and Staff accounts are created by your Admin.
              </p>
            </div>

            <button type="submit" disabled={loading} className="su-submit">
              {loading ? 'Creating account…' : 'Create Viewer Account →'}
            </button>
          </form>

          {/* Divider */}
          <div style={{ display:'flex', alignItems:'center', gap:12, margin:'24px 0' }}>
            <div style={{ flex:1, height:1, background:'rgba(37,99,168,0.10)' }}/>
            <span style={{ fontSize:12, color:'#7aaac8', fontWeight:500, fontFamily:'DM Sans, sans-serif' }}>or</span>
            <div style={{ flex:1, height:1, background:'rgba(37,99,168,0.10)' }}/>
          </div>

          <p style={{ textAlign:'center', fontSize:14, margin:0, color:'#7aaac8', fontFamily:'DM Sans, sans-serif', fontWeight:300 }}>
            Already have an account?{' '}
            <Link to="/login" className="su-login-link">Sign in →</Link>
          </p>

        </div>
      </div>
    </div>
  );
}