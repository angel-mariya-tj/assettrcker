// ████████████████████████████████████████████████████████████
// THEME: SOFT CORPORATE — FULLY LIGHT HOME
// Warm white surfaces · navy anchors · slate blue accents
// Exact Soft Lavender structure — light hero, palette & fonts swapped
// ████████████████████████████████████████████████████████████

import {
  LayoutDashboard, ClipboardList, ArrowLeftRight, Wrench,
  Activity, Shield, Clock, Menu, X, HeartPulse, ChevronRight,
  Leaf,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

const Home = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,700;1,9..40,400&display=swap');

        :root {
          /* Soft Corporate — Light palette */
          --sc-deepest:   #071628;
          --sc-deep:      #0f2545;
          --sc-mid:       #1a3a6b;
          --sc-core:      #2563a8;
          --sc-bright:    #3b82c4;
          --sc-vivid:     #60a5d8;
          --sc-soft:      #bfdbf0;
          --sc-mist:      #daeaf8;
          --sc-surface:   #eef5fb;
          --sc-white:     #fafcff;
          --sc-gold:      #c8973a;
          --sc-border:    rgba(37,99,168,0.10);
          --sc-border-md: rgba(37,99,168,0.20);
          --text-900:     #071628;
          --text-700:     #0f2545;
          --text-500:     #2d4f72;
          --text-300:     #7aaac8;
        }

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html, body, #root { width: 100%; min-height: 100vh; overflow-x: hidden; }
        body {
          font-family: 'DM Sans', -apple-system, sans-serif;
          background: var(--sc-white);
          color: var(--text-900);
          -webkit-font-smoothing: antialiased;
        }
        h1,h2,h3,h4 { font-family: 'DM Serif Display', Georgia, serif; }

        /* ── Navbar ── */
        .hn-nav-link {
          text-decoration: none; color: var(--text-500); font-size: 15px; font-weight: 500;
          padding: 6px 14px; border-radius: 8px; transition: color 0.2s, background 0.2s;
          font-family: 'DM Sans', sans-serif;
        }
        .hn-nav-link:hover { color: var(--sc-core); background: var(--sc-surface); }

        .hn-btn-login {
          color: var(--sc-deep); font-size: 14px; font-weight: 500;
          padding: 8px 22px; border-radius: 50px;
          border: 1.5px solid var(--sc-border-md);
          transition: all 0.2s; cursor: pointer;
          background: transparent; font-family: 'DM Sans', sans-serif;
        }
        .hn-btn-login:hover { background: var(--sc-surface); border-color: var(--sc-core); color: var(--sc-mid); }

        .hn-btn-signup {
          color: #fff; font-size: 14px; font-weight: 500;
          padding: 8px 22px; border-radius: 50px;
          background: linear-gradient(135deg, var(--sc-deep), var(--sc-core));
          border: none; box-shadow: 0 4px 16px rgba(15,37,69,0.28);
          transition: all 0.2s; cursor: pointer; font-family: 'DM Sans', sans-serif;
        }
        .hn-btn-signup:hover { box-shadow: 0 6px 22px rgba(37,99,168,0.38); transform: translateY(-1px); }

        .hn-mobile-nav-link {
          text-decoration: none; color: var(--sc-deep); font-size: 16px; font-weight: 500;
          padding: 6px 0; font-family: 'DM Sans', sans-serif;
        }

        /* ── CTA buttons ── */
        .hn-btn-primary {
          display: inline-flex; align-items: center; gap: 9px;
          font-size: 15px; font-weight: 500; padding: 13px 28px; border-radius: 50px;
          background: linear-gradient(135deg, var(--sc-deep) 0%, var(--sc-core) 100%);
          color: #fff; box-shadow: 0 6px 28px rgba(15,37,69,0.26);
          transition: all 0.22s; cursor: pointer; border: none; font-family: 'DM Sans', sans-serif;
        }
        .hn-btn-primary:hover { box-shadow: 0 10px 36px rgba(37,99,168,0.38); transform: translateY(-2px); }
        .hn-btn-primary:hover .hn-btn-arrow { transform: translateX(4px); }
        .hn-btn-arrow { transition: transform 0.2s; }

        .hn-btn-outline {
          display: inline-flex; align-items: center; font-size: 15px; font-weight: 500;
          padding: 13px 26px; border-radius: 50px;
          border: 1.5px solid var(--sc-border-md);
          background: transparent; color: var(--sc-deep);
          transition: all 0.22s; cursor: pointer; font-family: 'DM Sans', sans-serif;
        }
        .hn-btn-outline:hover { background: var(--sc-surface); border-color: var(--sc-core); transform: translateY(-2px); }

        /* ── Feature cards ── */
        .hn-feature-card {
          background: var(--sc-white); border: 1px solid var(--sc-border);
          border-radius: 24px; padding: 32px;
          transition: transform 0.22s, box-shadow 0.22s, border-color 0.22s;
          position: relative; overflow: hidden;
        }
        .hn-feature-card::before {
          content: ''; position: absolute; top: 0; right: 0; width: 90px; height: 90px;
          background: radial-gradient(circle at top right, var(--sc-mist) 0%, transparent 70%);
          pointer-events: none;
        }
        .hn-feature-card:hover { transform: translateY(-6px); box-shadow: 0 20px 50px rgba(15,37,69,0.10); border-color: var(--sc-vivid); }

        /* ── Step cards ── */
        .hn-step-card {
          background: var(--sc-white); border: 1px solid var(--sc-border);
          border-radius: 24px; padding: 36px 28px; text-align: center;
          transition: transform 0.22s, box-shadow 0.22s;
        }
        .hn-step-card:hover { transform: translateY(-6px); box-shadow: 0 16px 40px rgba(15,37,69,0.09); border-color: var(--sc-soft); }

        /* ── Stat cards ── */
        .hn-stat-item {
          background: var(--sc-white); border: 1px solid var(--sc-border);
          border-radius: 20px; padding: 28px 32px; text-align: center;
          transition: transform 0.2s, box-shadow 0.2s; flex: 1; min-width: 160px;
        }
        .hn-stat-item:hover { transform: translateY(-4px); box-shadow: 0 12px 32px rgba(15,37,69,0.09); }

        /* ── Footer links ── */
        .hn-footer-link {
          text-decoration: none; font-size: 14px; color: rgba(255,255,255,0.45);
          transition: color 0.2s; font-family: 'DM Sans', sans-serif;
        }
        .hn-footer-link:hover { color: var(--sc-vivid); }

        /* ── Animations ── */
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(28px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        .hn-fade > * { animation: fadeUp 0.65s ease both; }
        .hn-fade > *:nth-child(1) { animation-delay: 0.05s; }
        .hn-fade > *:nth-child(2) { animation-delay: 0.18s; }
        .hn-fade > *:nth-child(3) { animation-delay: 0.30s; }
        .hn-fade > *:nth-child(4) { animation-delay: 0.42s; }
        .hn-fade > *:nth-child(5) { animation-delay: 0.54s; }

        @media (max-width: 768px) {
          .hn-desktop-nav, .hn-nav-actions { display: none !important; }
          .hn-mobile-btn { display: flex !important; }
          .hn-hero-title { font-size: 38px !important; }
          .hn-footer-inner { flex-direction: column !important; align-items: flex-start !important; }
        }
        @media (max-width: 480px) {
          .hn-hero-title { font-size: 30px !important; }
          .hn-hero-actions { flex-direction: column !important; align-items: stretch !important; }
          .hn-btn-primary, .hn-btn-outline { justify-content: center !important; }
        }
      `}</style>

      <div style={{ width:'100%', minHeight:'100vh', display:'flex', flexDirection:'column', overflowX:'hidden', background:'var(--sc-white)' }}>

        {/* ── NAVBAR ── */}
        <nav style={{
          position:'sticky', top:0, zIndex:100, width:'100%',
          background:'rgba(250,252,255,0.94)',
          backdropFilter:'blur(16px)',
          borderBottom:'1px solid var(--sc-border)',
          height:68, padding:'0 40px',
          display:'flex', alignItems:'center', justifyContent:'space-between',
          boxShadow:'0 1px 0 rgba(37,99,168,0.07)',
        }}>
          <a href="/" style={{ display:'flex', alignItems:'center', gap:10, textDecoration:'none', flexShrink:0 }}>
            <div style={{ width:36, height:36, borderRadius:11, background:'linear-gradient(135deg, #0f2545, #2563a8)', display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 4px 14px rgba(15,37,69,0.28)' }}>
              <Activity size={18} color="#daeaf8"/>
            </div>
            <span style={{ fontSize:22, fontWeight:400, color:'var(--text-900)', letterSpacing:'-0.3px', fontFamily:'DM Serif Display, serif' }}>
              HAMS
            </span>
          </a>

          <ul className="hn-desktop-nav" style={{ display:'flex', listStyle:'none', gap:2, alignItems:'center' }}>
            {["Features","How It Works","Stats","Contact"].map(item=>(
              <li key={item}><a href={`#${item.toLowerCase().replace(/\s+/g,"-")}`} className="hn-nav-link">{item}</a></li>
            ))}
          </ul>

          <div className="hn-nav-actions" style={{ display:'flex', alignItems:'center', gap:10, flexShrink:0 }}>
            <button className="hn-btn-login" onClick={()=>navigate('/login')}>Log In</button>
            <button className="hn-btn-signup" onClick={()=>navigate('/signup')}>Get Started</button>
          </div>

          <button className="hn-mobile-btn" onClick={()=>setMobileMenuOpen(!mobileMenuOpen)} aria-label="Toggle menu"
            style={{ display:'none', background:'none', border:'none', cursor:'pointer', color:'var(--sc-deep)', padding:4, alignItems:'center' }}>
            {mobileMenuOpen ? <X size={24}/> : <Menu size={24}/>}
          </button>

          {mobileMenuOpen && (
            <div style={{ position:'absolute', top:68, left:0, right:0, background:'#fff', borderBottom:'1px solid var(--sc-border)', padding:'16px 24px 20px', display:'flex', flexDirection:'column', gap:12, boxShadow:'0 12px 32px rgba(15,37,69,0.10)', zIndex:99 }}>
              {["Features","How It Works","Stats","Contact"].map(item=>(
                <a key={item} href={`#${item.toLowerCase().replace(/\s+/g,"-")}`} className="hn-mobile-nav-link" onClick={()=>setMobileMenuOpen(false)}>{item}</a>
              ))}
              <div style={{ display:'flex', gap:10, paddingTop:10, borderTop:'1px solid var(--sc-border)' }}>
                <button className="hn-btn-login" onClick={()=>{ setMobileMenuOpen(false); navigate('/login'); }}>Log In</button>
                <button className="hn-btn-signup" onClick={()=>{ setMobileMenuOpen(false); navigate('/signup'); }}>Get Started</button>
              </div>
            </div>
          )}
        </nav>

        {/* ── HERO — fully light ── */}
        <section style={{
          width:'100%',
          minHeight:'calc(100vh - 68px)',
          display:'flex', alignItems:'center', justifyContent:'center',
          background:'var(--sc-white)',
          backgroundImage:
            'radial-gradient(at 15% 10%,  rgba(59,130,196,0.13) 0px, transparent 55%),' +
            'radial-gradient(at 85% 8%,   rgba(37,99,168,0.09)  0px, transparent 50%),' +
            'radial-gradient(at 65% 88%,  rgba(96,165,216,0.10) 0px, transparent 50%),' +
            'radial-gradient(at 8%  80%,  rgba(15,37,69,0.06)   0px, transparent 45%)',
          padding:'80px 24px 60px',
          position:'relative', overflow:'hidden',
        }}>
          {/* Subtle dot grid */}
          <div style={{ position:'absolute', inset:0, backgroundImage:'radial-gradient(circle, rgba(37,99,168,0.08) 1px, transparent 1px)', backgroundSize:'32px 32px', pointerEvents:'none' }}/>

          <div className="hn-fade" style={{ display:'flex', flexDirection:'column', alignItems:'center', textAlign:'center', maxWidth:740, width:'100%', position:'relative', zIndex:1 }}>

            {/* Badge */}
            <div style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'7px 18px', borderRadius:100, background:'var(--sc-mist)', border:'1px solid var(--sc-border-md)', color:'var(--sc-deep)', fontSize:13, fontWeight:500, marginBottom:36, letterSpacing:'0.2px', fontFamily:'DM Sans, sans-serif' }}>
              <HeartPulse size={14} color="var(--sc-core)"/>
              <span>Trusted by Hospitals Across India</span>
              <span style={{ width:6, height:6, borderRadius:'50%', background:'var(--sc-core)', display:'inline-block' }}/>
            </div>

            {/* Headline */}
            <h1 className="hn-hero-title" style={{ fontSize:'clamp(42px, 6vw, 78px)', fontWeight:400, lineHeight:1.06, letterSpacing:-2, marginBottom:28, color:'var(--text-900)', fontFamily:'DM Serif Display, serif' }}>
              <span style={{ display:'block' }}>Hospital</span>
              <span style={{ display:'block', fontStyle:'italic', background:'linear-gradient(120deg, var(--sc-deepest) 0%, var(--sc-deep) 40%, var(--sc-core) 100%)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>
                Asset Management System (HAMS)
              </span>
            </h1>

            {/* Gold rule */}
            <div style={{ width:56, height:3, background:'linear-gradient(90deg, var(--sc-gold), transparent)', borderRadius:2, marginBottom:28 }}/>

            <p style={{ fontSize:18, color:'var(--text-500)', lineHeight:1.85, maxWidth:520, margin:'0 auto 48px', fontFamily:'DM Sans, sans-serif', fontWeight:300 }}>
              Track, assign, and maintain hospital equipment with real-time visibility across your entire facility — from a single, elegant dashboard.
            </p>

            {/* Buttons */}
            <div className="hn-hero-actions" style={{ display:'flex', gap:14, alignItems:'center', justifyContent:'center', flexWrap:'wrap' }}>
              <button className="hn-btn-primary" onClick={()=>navigate('/signup')}>
                Get Started Free <ChevronRight size={17} className="hn-btn-arrow"/>
              </button>
              <button className="hn-btn-outline" onClick={()=>navigate('/login')}>Log In</button>
            </div>

            {/* Stat pill */}
            <div style={{ display:'flex', alignItems:'center', marginTop:56, flexWrap:'wrap', justifyContent:'center', background:'var(--sc-surface)', border:'1px solid var(--sc-border)', borderRadius:100, padding:'14px 30px', boxShadow:'0 1px 8px rgba(15,37,69,0.06), inset 0 1px 0 rgba(255,255,255,0.80)' }}>
              {[{ num:'10,000+', label:'Assets Tracked' },{ num:'500+', label:'Hospitals' },{ num:'99.9%', label:'Uptime' }].map((s,i)=>(
                <div key={s.label} style={{ display:'flex', alignItems:'center' }}>
                  {i>0 && <div style={{ width:1, height:28, background:'var(--sc-border)', margin:'0 24px' }}/>}
                  <div style={{ textAlign:'center' }}>
                    <div style={{ fontSize:18, fontWeight:700, color:'var(--sc-deep)', letterSpacing:-0.5, fontFamily:'DM Sans, sans-serif' }}>{s.num}</div>
                    <div style={{ fontSize:11, color:'var(--text-300)', fontWeight:500, marginTop:1, letterSpacing:'0.4px' }}>{s.label}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── FEATURES ── */}
        <section id="features" style={{ width:'100%', background:'var(--sc-mist)', padding:'100px 24px', borderTop:'1px solid var(--sc-border)' }}>
          <div style={{ maxWidth:1160, margin:'0 auto' }}>
            <div style={{ textAlign:'center', marginBottom:64 }}>
              <span style={{ display:'inline-flex', alignItems:'center', gap:6, fontSize:11, fontWeight:500, letterSpacing:'2px', textTransform:'uppercase', color:'var(--sc-core)', marginBottom:16, fontFamily:'DM Sans, sans-serif' }}>
                <Leaf size={12}/> Core Modules
              </span>
              <h2 style={{ fontSize:'clamp(28px,3vw,44px)', fontWeight:400, color:'var(--text-900)', marginBottom:14, fontFamily:'DM Serif Display, serif' }}>
                Everything your team needs
              </h2>
              <p style={{ fontSize:16, color:'var(--text-500)', maxWidth:500, margin:'0 auto', lineHeight:1.7, fontFamily:'DM Sans, sans-serif' }}>
                Four powerful modules working seamlessly together
              </p>
            </div>

            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(260px, 1fr))', gap:24 }}>
              {[
                { icon:<LayoutDashboard size={22}/>, title:"Dashboard",              desc:"Real-time overview of all hospital assets, utilization rates, and key metrics at a glance.",        bg:'linear-gradient(135deg, #bfdbf0, #2563a8)', glow:'rgba(37,99,168,0.22)'  },
                { icon:<ClipboardList size={22}/>,   title:"Asset Registry",          desc:"Track and catalog every piece of equipment with detailed records, history, and documentation.",    bg:'linear-gradient(135deg, #60a5d8, #1a3a6b)', glow:'rgba(26,58,107,0.22)'  },
                { icon:<ArrowLeftRight size={22}/>,  title:"Assignments & Transfers", desc:"Assign assets to specific locations and handle reassignments with full audit trails.",             bg:'linear-gradient(135deg, #3b82c4, #0f2545)', glow:'rgba(15,37,69,0.22)'   },
                { icon:<Wrench size={22}/>,          title:"Maintenance Scheduling",  desc:"Plan and track asset maintenance, generate reports, and reduce equipment downtime.",               bg:'linear-gradient(135deg, #2563a8, #071628)', glow:'rgba(37,99,168,0.28)'  },
              ].map(f=>(
                <div key={f.title} className="hn-feature-card">
                  <div style={{ width:52, height:52, borderRadius:16, background:f.bg, display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', marginBottom:24, boxShadow:`0 6px 20px ${f.glow}` }}>{f.icon}</div>
                  <h3 style={{ fontSize:17, fontWeight:400, color:'var(--text-900)', marginBottom:10, fontFamily:'DM Serif Display, serif' }}>{f.title}</h3>
                  <p style={{ fontSize:14, color:'var(--text-500)', lineHeight:1.78, fontFamily:'DM Sans, sans-serif' }}>{f.desc}</p>
                  <div style={{ marginTop:22, display:'flex', alignItems:'center', gap:5, color:'var(--sc-core)', fontSize:13, fontWeight:500, fontFamily:'DM Sans, sans-serif', cursor:'pointer' }}>
                    Learn more <ChevronRight size={14}/>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── HOW IT WORKS ── */}
        <section id="how-it-works" style={{ width:'100%', padding:'100px 24px', background:'var(--sc-white)', borderTop:'1px solid var(--sc-border)' }}>
          <div style={{ maxWidth:1160, margin:'0 auto' }}>
            <div style={{ textAlign:'center', marginBottom:64 }}>
              <span style={{ display:'inline-block', fontSize:11, fontWeight:500, letterSpacing:'2px', textTransform:'uppercase', color:'var(--sc-core)', marginBottom:16, fontFamily:'DM Sans, sans-serif' }}>Workflow</span>
              <h2 style={{ fontSize:'clamp(28px,3vw,44px)', fontWeight:400, color:'var(--text-900)', marginBottom:14, fontFamily:'DM Serif Display, serif' }}>
                Up and running in four steps
              </h2>
              <p style={{ fontSize:16, color:'var(--text-500)', maxWidth:460, margin:'0 auto', lineHeight:1.7, fontFamily:'DM Sans, sans-serif' }}>
                Simple enough for any team member, powerful enough for the whole hospital
              </p>
            </div>

            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(240px, 1fr))', gap:24 }}>
              {[
                { num:"01", title:"Register Assets",       desc:"Add equipment with serial numbers, vendor info, and department location.",       accent:'var(--sc-deep)'   },
                { num:"02", title:"Assign to Departments", desc:"Allocate assets to wards or staff with one click. All changes are logged.",      accent:'var(--sc-core)'   },
                { num:"03", title:"Track & Monitor",       desc:"Monitor status, utilisation, and health from a live dashboard.",                 accent:'var(--sc-mid)'    },
                { num:"04", title:"Report & Optimise",     desc:"Use analytics to reduce downtime, control costs, and plan procurement.",         accent:'var(--sc-bright)' },
              ].map(s=>(
                <div key={s.num} className="hn-step-card">
                  <div style={{ display:'inline-flex', alignItems:'center', justifyContent:'center', width:56, height:56, borderRadius:16, background:'var(--sc-mist)', border:`1.5px solid ${s.accent}30`, marginBottom:20 }}>
                    <span style={{ fontSize:20, fontWeight:700, letterSpacing:-1, fontFamily:'DM Sans, sans-serif', background:`linear-gradient(135deg, ${s.accent}, var(--sc-core))`, WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>{s.num}</span>
                  </div>
                  <h3 style={{ fontSize:16, fontWeight:400, color:'var(--text-900)', marginBottom:10, fontFamily:'DM Serif Display, serif' }}>{s.title}</h3>
                  <p style={{ fontSize:14, color:'var(--text-500)', lineHeight:1.75, fontFamily:'DM Sans, sans-serif' }}>{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── STATS ── */}
        <section id="stats" style={{ width:'100%', padding:'80px 24px', background:'var(--sc-surface)', borderTop:'1px solid var(--sc-border)', borderBottom:'1px solid var(--sc-border)', position:'relative', overflow:'hidden' }}>
          <div style={{ position:'absolute', top:'50%', left:'50%', transform:'translate(-50%,-50%)', width:600, height:600, borderRadius:'50%', background:'radial-gradient(circle, rgba(37,99,168,0.07) 0%, transparent 65%)', pointerEvents:'none' }}/>
          <div style={{ position:'absolute', inset:0, backgroundImage:'radial-gradient(circle, rgba(37,99,168,0.07) 1px, transparent 1px)', backgroundSize:'28px 28px', pointerEvents:'none' }}/>

          <div style={{ maxWidth:960, margin:'0 auto', position:'relative', zIndex:1 }}>
            <div style={{ textAlign:'center', marginBottom:52 }}>
              <h2 style={{ fontSize:'clamp(26px,3vw,40px)', fontWeight:400, color:'var(--text-900)', fontFamily:'DM Serif Display, serif', marginBottom:10 }}>Trusted at scale</h2>
              <p style={{ fontSize:15, color:'var(--text-500)', fontFamily:'DM Sans, sans-serif' }}>Numbers that speak for themselves</p>
            </div>
            <div style={{ display:'flex', justifyContent:'center', flexWrap:'wrap', gap:20 }}>
              {[
                { icon:<ClipboardList size={28}/>, num:"10,000+", label:"Assets Tracked",  color:'var(--sc-deep)'  },
                { icon:<Shield size={28}/>,        num:"500+",    label:"Hospitals",        color:'var(--sc-core)'  },
                { icon:<Clock size={28}/>,         num:"99.9%",   label:"Uptime Guarantee", color:'var(--sc-mid)'   },
              ].map(s=>(
                <div key={s.label} className="hn-stat-item" style={{ maxWidth:240 }}>
                  <div style={{ width:56, height:56, borderRadius:16, background:'var(--sc-white)', border:'1px solid var(--sc-border)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 18px', color:s.color, boxShadow:'0 4px 14px rgba(15,37,69,0.07)' }}>{s.icon}</div>
                  <div style={{ fontSize:44, fontWeight:700, color:'var(--text-900)', letterSpacing:-2, lineHeight:1, fontFamily:'DM Sans, sans-serif', marginBottom:8 }}>{s.num}</div>
                  <div style={{ fontSize:14, color:'var(--text-500)', fontWeight:400, fontFamily:'DM Sans, sans-serif' }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── CTA ── */}
        <section style={{ width:'100%', background:'var(--sc-white)', padding:'100px 24px' }}>
          <div style={{ maxWidth:680, margin:'0 auto', textAlign:'center' }}>
            <div style={{ width:80, height:80, borderRadius:'50%', background:'linear-gradient(135deg, var(--sc-mist), var(--sc-soft))', border:'1.5px solid var(--sc-border-md)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 32px', boxShadow:'0 8px 28px rgba(15,37,69,0.10)' }}>
              <Activity size={32} color="var(--sc-deep)"/>
            </div>
            <h2 style={{ fontSize:'clamp(28px,3vw,46px)', fontWeight:400, color:'var(--text-900)', marginBottom:18, lineHeight:1.15, fontFamily:'DM Serif Display, serif' }}>
              Ready to take control of your{' '}
              <span style={{ fontStyle:'italic', background:'linear-gradient(135deg, var(--sc-deep), var(--sc-core))', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>hospital assets?</span>
            </h2>
            <p style={{ fontSize:17, color:'var(--text-500)', lineHeight:1.80, marginBottom:44, fontFamily:'DM Sans, sans-serif', fontWeight:300 }}>
              Join hundreds of hospitals already using HAMS to reduce downtime, cut costs, and improve patient care.
            </p>
            <div style={{ display:'flex', gap:14, justifyContent:'center', flexWrap:'wrap' }}>
              <button className="hn-btn-primary" onClick={()=>navigate('/signup')}>
                Start for Free <ChevronRight size={17} className="hn-btn-arrow"/>
              </button>
              <button className="hn-btn-outline" onClick={()=>navigate('/login')}>Already have an account?</button>
            </div>
            <p style={{ marginTop:28, fontSize:13, color:'var(--text-300)', fontFamily:'DM Sans, sans-serif' }}>
              No credit card required · Free 14-day trial · Cancel anytime
            </p>
          </div>
        </section>

        {/* ── FOOTER ── */}
        <footer id="contact" style={{
          width:'100%',
          background:'linear-gradient(135deg, #071628 0%, #0f2545 60%, #1a3a6b 100%)',
          padding:'52px 24px',
          borderTop:'1px solid rgba(37,99,168,0.20)',
          position:'relative', overflow:'hidden',
        }}>
          <div style={{ position:'absolute', inset:0, backgroundImage:'radial-gradient(circle, rgba(37,99,168,0.07) 1px, transparent 1px)', backgroundSize:'24px 24px', pointerEvents:'none' }}/>

          <div className="hn-footer-inner" style={{ maxWidth:1160, margin:'0 auto', position:'relative', zIndex:1, display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:24 }}>
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
              <div style={{ width:34, height:34, background:'linear-gradient(135deg, #0f2545, #2563a8)', borderRadius:10, display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 4px 12px rgba(15,37,69,0.35)' }}>
                <Activity size={16} color="#daeaf8"/>
              </div>
              <span style={{ fontSize:18, fontWeight:400, color:'#fff', fontFamily:'DM Serif Display, serif' }}>HAMS</span>
            </div>
            <div style={{ display:'flex', gap:28, flexWrap:'wrap' }}>
              {["Features","About","Contact","Privacy"].map(l=>(
                <a key={l} href={`#${l.toLowerCase()}`} className="hn-footer-link">{l}</a>
              ))}
            </div>
            <p style={{ fontSize:13, color:'rgba(255,255,255,0.28)', fontFamily:'DM Sans, sans-serif' }}>
              © 2026 HAMS. All rights reserved.
            </p>
          </div>
        </footer>

      </div>
    </>
  );
};

export default Home;