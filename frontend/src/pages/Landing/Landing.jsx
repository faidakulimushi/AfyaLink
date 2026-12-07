import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import {
  MdWarning,
  MdPeople,
  MdBarChart,
  MdSwapHoriz,
  MdNotifications,
  MdSecurity,
  MdArrowForward,
  MdCheckCircle,
  MdMenu,
  MdClose,
  MdPhone,
  MdEmail,
  MdLocationOn,
  MdFavorite,
  MdSpeed,
  MdGroups,
} from 'react-icons/md';
import styles from './Landing.module.css';
import Logo from '../../components/common/Logo';

const features = [
  {
    icon: MdWarning,
    color: '#EF4444',
    bg: '#FEE2E2',
    title: 'Emergency Alerts',
    description:
      'Instantly report and track emergency health cases. Critical alerts reach the right responders in seconds.',
  },
  {
    icon: MdSwapHoriz,
    color: '#2563EB',
    bg: '#DBEAFE',
    title: 'Smart Referrals',
    description:
      'Seamlessly refer patients across facilities with full status tracking from submission to resolution.',
  },
  {
    icon: MdPeople,
    color: '#22C55E',
    bg: '#DCFCE7',
    title: 'Patient Management',
    description:
      'Maintain comprehensive patient records with medical history, consultations, and care timelines.',
  },
  {
    icon: MdNotifications,
    color: '#F59E0B',
    bg: '#FEF3C7',
    title: 'Real-Time Notifications',
    description:
      'Stay informed with live notifications on case updates, referral status changes, and critical alerts.',
  },
  {
    icon: MdBarChart,
    color: '#7C3AED',
    bg: '#EDE9FE',
    title: 'Analytics & Insights',
    description:
      'Visualise health trends, monitor response times, and generate evidence-based reports for NGOs.',
  },
  {
    icon: MdSecurity,
    color: '#0891B2',
    bg: '#CFFAFE',
    title: 'Role-Based Access',
    description:
      'Granular permissions for administrators, healthcare workers, CHWs, and patients keep data secure.',
  },
];

const stats = [
  { value: '500+', label: 'Emergency Cases Handled' },
  { value: '1,200+', label: 'Patients Registered' },
  { value: '98%', label: 'Alert Response Rate' },
  { value: '4', label: 'User Roles Supported' },
];

const NAV_LINKS = [
  { label: 'Home',         href: '#home' },
  { label: 'Features',     href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'About',        href: '#about' },
  { label: 'Contact',      href: '#contact' },
];

const Landing = () => {
  const { isAuthenticated } = useAuth();
  const [menuOpen,    setMenuOpen]    = useState(false);
  const [scrolled,    setScrolled]    = useState(false);
  const [activeLink,  setActiveLink]  = useState('#home');
  const [formData,    setFormData]    = useState({ name: '', email: '', subject: '', message: '' });
  const [formSent,    setFormSent]    = useState(false);
  const [formLoading, setFormLoading] = useState(false);

  const handleFormChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    const { name, email, subject, message } = formData;
    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) {
      toast.error('Please fill in all fields.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    setFormLoading(true);
    setTimeout(() => {
      setFormLoading(false);
      setFormSent(true);
      setFormData({ name: '', email: '', subject: '', message: '' });
      toast.success('Message sent! We will get back to you soon.');
    }, 1000);
  };

  // Navbar shadow on scroll
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Highlight active section via IntersectionObserver
  useEffect(() => {
    const ids = ['home', 'features', 'how-it-works', 'about', 'contact'];
    const observers = ids.map((id) => {
      const el = document.getElementById(id);
      if (!el) return null;
      const obs = new IntersectionObserver(
        ([entry]) => { if (entry.isIntersecting) setActiveLink(`#${id}`); },
        { rootMargin: '-40% 0px -55% 0px' }
      );
      obs.observe(el);
      return obs;
    });
    return () => observers.forEach((o) => o && o.disconnect());
  }, []);

  const smoothScroll = useCallback((e, href) => {
    e.preventDefault();
    setMenuOpen(false);
    const target = document.querySelector(href);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // Do not auto-redirect — authenticated users can always view the landing page

  return (
    <div className={styles.page}>
      {/* ════════════════════════════════════════
          NAVBAR
      ════════════════════════════════════════ */}
      <header className={`${styles.topNav} ${scrolled ? styles.topNavScrolled : ''}`}>
        <div className={styles.navInner}>

          {/* Left — Brand */}
          <a href="#home" className={styles.navBrand} onClick={(e) => smoothScroll(e, '#home')}>
            <div className={styles.navLogoBox}>
              <Logo className={styles.navLogoImage} />
            </div>
          </a>

          {/* Center — Desktop nav links */}
          <nav className={styles.navLinks}>
            {NAV_LINKS.map(({ label, href }) => (
              <a
                key={href}
                href={href}
                className={`${styles.navLink} ${activeLink === href ? styles.navLinkActive : ''}`}
                onClick={(e) => smoothScroll(e, href)}
              >
                {label}
              </a>
            ))}
          </nav>

          {/* Right — CTA buttons */}
          <div className={styles.navActions}>
            <Link to="/fundraising" className={styles.navLoginBtn}>
              Support a Patient
            </Link>
            <Link to="/login" className={styles.navLoginBtn}>
              Login
            </Link>
            <Link to="/login" className={styles.navGetStartedBtn}>
              Get Started <MdArrowForward size={15} />
            </Link>
          </div>

          {/* Hamburger */}
          <button
            className={styles.hamburger}
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <MdClose size={24} /> : <MdMenu size={24} />}
          </button>
        </div>

        {/* Mobile drawer */}
        {menuOpen && (
          <div className={styles.mobileMenu}>
            {NAV_LINKS.map(({ label, href }) => (
              <a
                key={href}
                href={href}
                className={`${styles.mobileLink} ${activeLink === href ? styles.mobileLinkActive : ''}`}
                onClick={(e) => smoothScroll(e, href)}
              >
                {label}
              </a>
            ))}
            <div className={styles.mobileCtas}>
              <Link to="/fundraising" className={styles.navLoginBtn} onClick={() => setMenuOpen(false)}>
                Support a Patient
              </Link>
              <Link to="/login" className={styles.navLoginBtn} onClick={() => setMenuOpen(false)}>
                Login
              </Link>
              <Link to="/login" className={styles.navGetStartedBtn} onClick={() => setMenuOpen(false)}>
                Get Started <MdArrowForward size={15} />
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* ════════════════════════════════════════
          HERO
      ════════════════════════════════════════ */}
      <section id="home" className={styles.hero}>
        <div className={styles.heroBg} aria-hidden="true">
          <div className={styles.heroBlobA} />
          <div className={styles.heroBlobB} />
        </div>
        <div className={styles.heroContent}>
          <div className={styles.heroBadge}>
            <MdCheckCircle size={15} />
            <span>Trusted by NGOs &amp; Healthcare Organisations</span>
          </div>
          <h1 className={styles.heroTitle}>
            Emergency Healthcare
            <br />
            <span className={styles.heroTitleAccent}>Management Platform</span>
          </h1>
          <p className={styles.heroTagline}>"Every Alert Can Save a Life."</p>
          <p className={styles.heroDesc}>
            AfyaLink connects refugees, community health workers, and healthcare providers
            on a single platform — enabling real-time emergency alerts, intelligent patient
            referrals, and data-driven healthcare decisions for underserved communities.
          </p>
          <div className={styles.heroCta}>
            <Link to="/login" className={styles.ctaPrimary}>
              Get Started <MdArrowForward size={18} />
            </Link>
            <a href="#features" className={styles.ctaSecondary} onClick={(e) => smoothScroll(e, '#features')}>
              Learn More
            </a>
          </div>
        </div>

        <div className={styles.heroVisual}>
          <div className={styles.visualCard}>
            <div className={styles.visualHeader}>
              <span className={styles.visualDot} style={{ background: '#EF4444' }} />
              <span className={styles.visualDot} style={{ background: '#F59E0B' }} />
              <span className={styles.visualDot} style={{ background: '#22C55E' }} />
              <span className={styles.visualTitle}>Live Dashboard</span>
            </div>
            <div className={styles.visualAlerts}>
              <div className={`${styles.alertRow} ${styles.alertCritical}`}>
                <MdWarning size={16} />
                <span>Critical: Severe trauma — Block C</span>
                <span className={styles.alertTime}>now</span>
              </div>
              <div className={`${styles.alertRow} ${styles.alertHigh}`}>
                <MdWarning size={16} />
                <span>High: Obstetric emergency — Zone 4</span>
                <span className={styles.alertTime}>2m ago</span>
              </div>
              <div className={`${styles.alertRow} ${styles.alertMedium}`}>
                <MdSwapHoriz size={16} />
                <span>Referral accepted — District Hospital</span>
                <span className={styles.alertTime}>5m ago</span>
              </div>
              <div className={`${styles.alertRow} ${styles.alertLow}`}>
                <MdCheckCircle size={16} />
                <span>Patient discharged successfully</span>
                <span className={styles.alertTime}>12m ago</span>
              </div>
            </div>
            <div className={styles.visualStats}>
              <div className={styles.visualStat}>
                <span className={styles.visualStatVal}>24</span>
                <span className={styles.visualStatLabel}>Active Cases</span>
              </div>
              <div className={styles.visualStat}>
                <span className={styles.visualStatVal}>8</span>
                <span className={styles.visualStatLabel}>Pending Referrals</span>
              </div>
              <div className={styles.visualStat}>
                <span className={styles.visualStatVal}>142</span>
                <span className={styles.visualStatLabel}>Patients Today</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════
          STATS STRIP
      ════════════════════════════════════════ */}
      <section className={styles.statsStrip}>
        <div className={styles.statsInner}>
          {stats.map((s) => (
            <div key={s.label} className={styles.statItem}>
              <span className={styles.statValue}>{s.value}</span>
              <span className={styles.statLabel}>{s.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ════════════════════════════════════════
          FEATURES
      ════════════════════════════════════════ */}
      <section id="features" className={styles.features}>
        <div className={styles.featuresInner}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTag}>Platform Features</span>
            <h2 className={styles.sectionTitle}>Everything You Need in One Place</h2>
            <p className={styles.sectionSubtitle}>
              A unified system built for frontline healthcare teams operating in
              resource-constrained environments.
            </p>
          </div>
          <div className={styles.featureGrid}>
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className={styles.featureCard}>
                  <div className={styles.featureIcon} style={{ background: f.bg, color: f.color }}>
                    <Icon size={26} />
                  </div>
                  <h3 className={styles.featureTitle}>{f.title}</h3>
                  <p className={styles.featureDesc}>{f.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════
          HOW IT WORKS
      ════════════════════════════════════════ */}
      <section id="how-it-works" className={styles.howItWorks}>
        <div className={styles.howInner}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTag}>How It Works</span>
            <h2 className={styles.sectionTitle}>Simple. Fast. Lifesaving.</h2>
            <p className={styles.sectionSubtitle}>
              From reporting an emergency to delivering care — AfyaLink streamlines every step.
            </p>
          </div>
          <div className={styles.stepsGrid}>
            {[
              { step: '01', icon: MdWarning,   color: '#EF4444', bg: '#FEE2E2', title: 'Report an Emergency', desc: 'A community health worker or patient submits an emergency report with location and severity details directly from the field.' },
              { step: '02', icon: MdNotifications, color: '#F59E0B', bg: '#FEF3C7', title: 'Instant Alert Sent',    desc: 'Healthcare workers receive a real-time notification with full case details and can acknowledge or escalate immediately.' },
              { step: '03', icon: MdSwapHoriz,  color: '#2563EB', bg: '#DBEAFE', title: 'Referral Initiated',  desc: 'The patient is referred to the appropriate facility. All parties track status updates from pending through to completion.' },
              { step: '04', icon: MdCheckCircle,color: '#22C55E', bg: '#DCFCE7', title: 'Care Delivered',      desc: 'Treatment is administered and the case is closed. Analytics capture the full journey for continuous improvement.' },
            ].map(({ step, icon: Icon, color, bg, title, desc }) => (
              <div key={step} className={styles.stepCard}>
                <div className={styles.stepNumber}>{step}</div>
                <div className={styles.stepIconBox} style={{ background: bg, color }}>
                  <Icon size={28} />
                </div>
                <h3 className={styles.stepTitle}>{title}</h3>
                <p className={styles.stepDesc}>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════
          ABOUT
      ════════════════════════════════════════ */}
      <section id="about" className={styles.about}>
        <div className={styles.aboutInner}>
          <div className={styles.aboutText}>
            <span className={styles.sectionTag}>About AfyaLink</span>
            <h2 className={styles.sectionTitle} style={{ textAlign: 'left', marginBottom: '1.25rem' }}>
              Built for Communities<br />That Need Care Most
            </h2>
            <p className={styles.aboutDesc}>
              AfyaLink was designed to bridge the gap between underserved refugee communities and
              quality healthcare. Our platform empowers community health workers to report emergencies
              in real time, enables healthcare professionals to coordinate care efficiently, and gives
              administrators the analytics they need to drive evidence-based decisions.
            </p>
            <p className={styles.aboutDesc}>
              We believe that geography and resource constraints should never be a barrier to life-saving
              healthcare. AfyaLink is our contribution to making that belief a reality.
            </p>
            <div className={styles.aboutValues}>
              {[
                { icon: MdFavorite,  color: '#EF4444', label: 'Human-Centred' },
                { icon: MdSpeed,     color: '#2563EB', label: 'Fast Response' },
                { icon: MdSecurity,  color: '#22C55E', label: 'Secure & Private' },
                { icon: MdGroups,    color: '#7C3AED', label: 'Community-Driven' },
              ].map(({ icon: Icon, color, label }) => (
                <div key={label} className={styles.valueChip}>
                  <Icon size={18} style={{ color }} />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
          <div className={styles.aboutCards}>
            <div className={styles.aboutStatCard}>
              <span className={styles.aboutStatVal}>500+</span>
              <span className={styles.aboutStatLabel}>Emergency Cases Managed</span>
            </div>
            <div className={styles.aboutStatCard}>
              <span className={styles.aboutStatVal}>1,200+</span>
              <span className={styles.aboutStatLabel}>Patients Registered</span>
            </div>
            <div className={styles.aboutStatCard}>
              <span className={styles.aboutStatVal}>98%</span>
              <span className={styles.aboutStatLabel}>Alert Response Rate</span>
            </div>
            <div className={styles.aboutStatCard}>
              <span className={styles.aboutStatVal}>4</span>
              <span className={styles.aboutStatLabel}>Supported User Roles</span>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════
          ROLES (Who Uses AfyaLink)
      ════════════════════════════════════════ */}
      <section className={styles.roles}>
        <div className={styles.rolesInner}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTag}>Who Uses AfyaLink</span>
            <h2 className={styles.sectionTitle}>Built for Every Role in the Care Chain</h2>
          </div>
          <div className={styles.roleGrid}>
            {[
              { emoji: '👨‍⚕️', title: 'Healthcare Workers',      desc: 'Manage patients, process referrals, and respond to emergencies with full clinical context.' },
              { emoji: '🏘️',  title: 'Community Health Workers', desc: 'Report emergencies from the field and track case status from submission to resolution.' },
              { emoji: '🛡️',  title: 'Administrators',           desc: 'Oversee all operations, manage users, and generate reports for organisational planning.' },
              { emoji: '🤝',  title: 'Patients & Refugees',      desc: 'Access healthcare services, submit emergency reports, and track your care journey.' },
            ].map(({ emoji, title, desc }) => (
              <div key={title} className={styles.roleCard}>
                <span className={styles.roleEmoji}>{emoji}</span>
                <h4>{title}</h4>
                <p>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════
          CONTACT
      ════════════════════════════════════════ */}
      <section id="contact" className={styles.contact}>
        <div className={styles.contactInner}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTag}>Contact Us</span>
            <h2 className={styles.sectionTitle}>Get in Touch</h2>
            <p className={styles.sectionSubtitle}>
              Have a question or want to partner with us? We'd love to hear from you.
            </p>
          </div>
          <div className={styles.contactGrid}>
            {/* Contact info */}
            <div className={styles.contactInfo}>
              {[
                { icon: MdEmail,       color: '#2563EB', bg: '#DBEAFE', label: 'Email',   value: 'faidakulimushi431@gmail.com' },
                { icon: MdPhone,       color: '#22C55E', bg: '#DCFCE7', label: 'Phone',   value: '0733 689 669' },
                { icon: MdLocationOn,  color: '#EF4444', bg: '#FEE2E2', label: 'Location',value: 'Kakuma, Kenya' },
              ].map(({ icon: Icon, color, bg, label, value }) => (
                <div key={label} className={styles.contactItem}>
                  <div className={styles.contactIconBox} style={{ background: bg, color }}>
                    <Icon size={22} />
                  </div>
                  <div>
                    <span className={styles.contactLabel}>{label}</span>
                    <span className={styles.contactValue}>{value}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Contact form */}
            {formSent ? (
              <div className={styles.formSuccess}>
                <div className={styles.formSuccessIcon}>✅</div>
                <h3>Message Sent!</h3>
                <p>Thank you for reaching out. We'll get back to you as soon as possible.</p>
                <button
                  className={styles.ctaPrimary}
                  style={{ marginTop: '1rem' }}
                  onClick={() => setFormSent(false)}
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form className={styles.contactForm} onSubmit={handleFormSubmit} noValidate>
                <div className={styles.formRow}>
                  <div className={styles.formGroup}>
                    <label htmlFor="cf-name">Full Name</label>
                    <input
                      id="cf-name"
                      type="text"
                      name="name"
                      placeholder="Your name"
                      value={formData.name}
                      onChange={handleFormChange}
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label htmlFor="cf-email">Email</label>
                    <input
                      id="cf-email"
                      type="email"
                      name="email"
                      placeholder="you@example.com"
                      value={formData.email}
                      onChange={handleFormChange}
                    />
                  </div>
                </div>
                <div className={styles.formGroup}>
                  <label htmlFor="cf-subject">Subject</label>
                  <input
                    id="cf-subject"
                    type="text"
                    name="subject"
                    placeholder="How can we help?"
                    value={formData.subject}
                    onChange={handleFormChange}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label htmlFor="cf-message">Message</label>
                  <textarea
                    id="cf-message"
                    rows={4}
                    name="message"
                    placeholder="Write your message here..."
                    value={formData.message}
                    onChange={handleFormChange}
                  />
                </div>
                <button
                  type="submit"
                  className={styles.ctaPrimary}
                  style={{ width: '100%', justifyContent: 'center' }}
                  disabled={formLoading}
                >
                  {formLoading ? 'Sending...' : (<>Send Message <MdArrowForward size={18} /></>)}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════
          CTA BANNER
      ════════════════════════════════════════ */}
      <section className={styles.ctaBanner}>
        <div className={styles.ctaBannerInner}>
          <h2>Ready to Transform Healthcare Delivery?</h2>
          <p>Join the platform connecting communities with lifesaving care.</p>
          <Link to="/login" className={styles.ctaBannerBtn}>
            Sign In to AfyaLink <MdArrowForward size={18} />
          </Link>
        </div>
      </section>

      {/* ════════════════════════════════════════
          FOOTER
      ════════════════════════════════════════ */}
      <footer className={styles.footer}>
        {/* Top nav bar row */}
        <div className={styles.footerNavBar}>
          <div className={styles.footerNavInner}>
            <nav className={styles.footerNavLinks}>
              {NAV_LINKS.map(({ label, href }) => (
                <a key={href} href={href} className={styles.footerNavLink} onClick={(e) => smoothScroll(e, href)}>
                  {label}
                </a>
              ))}
            </nav>
          </div>
        </div>

        {/* Bottom brand + copy row */}
        <div className={styles.footerInner}>
          <div className={styles.footerBrand}>
            <div className={styles.footerLogoBox}><Logo className={styles.footerLogoImage} /></div>
            <div>
              <span className={styles.footerName}>AfyaLink</span>
              <p className={styles.footerTagline}>"Every Alert Can Save a Life."</p>
            </div>
          </div>
          <p className={styles.footerCopy}>
            © {new Date().getFullYear()} AfyaLink. Built for humanitarian healthcare.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
