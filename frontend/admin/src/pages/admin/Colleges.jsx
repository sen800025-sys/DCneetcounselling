import { useEffect, useState } from 'react';
import { supabase } from '../../supabaseClient';
import Sidebar from '../../components/admin/Sidebar';
import Header from '../../components/admin/Header';
import {
  Building2,
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Upload,
  X,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';

const INDIAN_STATES = [
  'Andaman & Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
  'Chandigarh', 'Chhattisgarh', 'Dadra & Nagar Haveli', 'Delhi', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir', 'Jharkhand', 'Karnataka', 'Kerala',
  'Ladakh', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

const COLLEGE_TYPES = ['Medical', 'Dental', 'AYUSH', 'Veterinary'];
const OWNERSHIP_TYPES = ['Government', 'Private', 'Deemed', 'Central / AIIMS', 'Trust'];
const CATEGORIES = ['General', 'OBC', 'EWS', 'SC', 'ST'];
const GALLERY_CATEGORIES = [
  'Main campus',
  'Academic Centre',
  'Hospital',
  'Lecture halls',
  'Library',
  'Hostels',
  'Campus facilities',
  'Campus',
];

const EMPTY_FORM = {
  id: null,
  college_id: '',
  college_name: '',
  short_name: '',
  slug: '',
  college_type: '',
  ownership: '',
  establishment_year: '',
  mbbs_annual_intake: '',
  mbbs_duration: '4.5 Years + 1 Year Compulsory Internship',
  admission_exam: 'NEET UG',
  affiliated_university: '',
  recognition: '[]',
  address: '',
  city: '',
  state: '',
  country: 'India',
  pincode: '',
  contact_number: '',
  email: '',
  official_website: '',
  college_image: '',
  description: '',
  seo_title: '',
  meta_description: '',
  courses_information: '[]',
  specializations: '[]',
  seat_information: '{}',
  fees_information: '{}',
  admission_information: '{}',
  eligibility: '{}',
  hospital_information: '{}',
  hostel_information: '{}',
  campus_facilities: '[]',
  bond_information: '{}',
  stipend_information: '{}',
  ranking_information: '{}',
  infrastructure_information: '{}',
  placement_data: '{}',
  faculty_information: '{}',
  gallery_information: '[]',
  reviews_information: '{}',
  scholarship_information: '[]',
  pros_cons: '{}',
  faq_information: '[]',
  contact_information: '{}',
  source_information: '[]',
  verification_status: 'unverified',
  publication_status: 'draft',
};

const JSON_SECTION_FIELDS = [
  { key: 'courses_information', label: 'Courses Information (JSON Array)', def: '[]' },
  { key: 'specializations', label: 'Specializations (JSON Array)', def: '[]' },
  { key: 'seat_information', label: 'Seat Information (JSON Object)', def: '{}' },
  { key: 'fees_information', label: 'Fees Information (JSON Object)', def: '{}' },
  { key: 'admission_information', label: 'Admission Process (JSON Object)', def: '{}' },
  { key: 'eligibility', label: 'Eligibility & Documents (JSON Object)', def: '{}' },
  { key: 'hospital_information', label: 'Hospital Information (JSON Object)', def: '{}' },
  { key: 'hostel_information', label: 'Hostel Information (JSON Object)', def: '{}' },
  { key: 'campus_facilities', label: 'Campus Facilities (JSON Array)', def: '[]' },
  { key: 'infrastructure_information', label: 'Infrastructure Information (JSON Object)', def: '{}' },
  { key: 'placement_data', label: 'Placement & Career Data (JSON Object)', def: '{}' },
  { key: 'bond_information', label: 'Bond Information (JSON Object)', def: '{}' },
  { key: 'stipend_information', label: 'Stipend Information (JSON Object)', def: '{}' },
  { key: 'ranking_information', label: 'Ranking Information (JSON Object)', def: '{}' },
  { key: 'recognition', label: 'Recognition Bodies (JSON Array)', def: '[]' },
  { key: 'faculty_information', label: 'Faculty & Departments (JSON Object)', def: '{}' },
  { key: 'gallery_information', label: 'Gallery Information (JSON Array)', def: '[]' },
  { key: 'reviews_information', label: 'Student Reviews & Ratings (JSON Object)', def: '{}' },
  { key: 'scholarship_information', label: 'Scholarships (JSON Array)', def: '[]' },
  { key: 'pros_cons', label: 'Pros & Cons (JSON Object)', def: '{}' },
  { key: 'faq_information', label: 'FAQ Information (JSON Array)', def: '[]' },
  { key: 'contact_information', label: 'Contact Information (JSON Object)', def: '{}' },
  { key: 'source_information', label: 'Source Information (JSON Array)', def: '[]' },
];

function slugify(str) {
  return String(str || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function prettyJson(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string') return val;
  try { return JSON.stringify(val, null, 2); } catch { return fallback; }
}

export default function Colleges() {
  const [colleges, setColleges] = useState([]);
  const [prefColleges, setPrefColleges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState('basic');
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Dedicated college_cutoffs state (Final Closing AIR only — no round fields)
  const [cutoffs, setCutoffs] = useState([]);
  const [cutoffsLoading, setCutoffsLoading] = useState(false);
  const [galleryCategory, setGalleryCategory] = useState('Main campus');
  const [newCutoff, setNewCutoff] = useState({
    course: 'MBBS',
    academic_year: 2026,
    counselling_authority: 'MCC',
    quota: 'All India',
    campus: '',
    examination: 'NEET UG',
    category: 'General',
    final_closing_rank: '',
    verification_status: 'verified',
    notes: '',
  });

  useEffect(() => {
    fetchColleges();
    fetchPrefLinks();
  }, []);

  const fetchColleges = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const { data, error } = await supabase
        .from('college_information')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) throw error;
      setColleges(data || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to fetch colleges');
    } finally {
      setLoading(false);
    }
  };

  const fetchPrefLinks = async () => {
    const { data } = await supabase
      .from('college_preferences')
      .select('id, college_name, state')
      .order('college_name', { ascending: true })
      .limit(1000);
    if (data) setPrefColleges(data);
  };

  const fetchCutoffs = async (collegeUuid) => {
    if (!collegeUuid) { setCutoffs([]); return; }
    setCutoffsLoading(true);
    const { data } = await supabase
      .from('college_cutoffs')
      .select('*')
      .eq('college_id', collegeUuid)
      .order('academic_year', { ascending: false })
      .order('quota', { ascending: true })
      .order('category', { ascending: true });
    setCutoffs(data || []);
    setCutoffsLoading(false);
  };

  const openNew = () => {
    setFormData(EMPTY_FORM);
    setCutoffs([]);
    setActiveTab('basic');
    setShowModal(true);
  };

  const openEdit = (item) => {
    const mapped = {
      ...EMPTY_FORM,
      ...item,
      college_id: item.college_id ?? '',
      establishment_year: item.establishment_year ?? '',
      mbbs_annual_intake: item.mbbs_annual_intake ?? '',
    };
    JSON_SECTION_FIELDS.forEach(({ key, def }) => {
      mapped[key] = prettyJson(item[key], def);
    });
    setFormData(mapped);
    setNewCutoff((prev) => ({
      ...prev,
      campus: item.slug === 'jipmer-puducherry' ? 'Puducherry' : '',
      counselling_authority: item.slug === 'jipmer-puducherry' ? 'MCC' : 'MCC AIQ',
      quota: item.slug === 'jipmer-puducherry' ? 'All India' : 'All India Quota (15%)',
      examination: 'NEET UG',
    }));
    setActiveTab('basic');
    setShowModal(true);
    fetchCutoffs(item.id);
  };

  const handleImageUpload = async (e, targetType) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const slug = slugify(formData.slug || formData.college_name);
    if (!slug) {
      alert('Enter College Name or Slug first before uploading images.');
      return;
    }

    setUploading(true);
    try {
      if (targetType === 'hero') {
        const file = files[0];
        const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
        const path = `colleges/${slug}/hero/main-${Date.now()}.${ext}`;
        const { error } = await supabase.storage.from('college-media').upload(path, file, { upsert: true });
        if (error) throw error;
        const { data } = supabase.storage.from('college-media').getPublicUrl(path);
        setFormData((prev) => ({ ...prev, college_image: data.publicUrl }));
      } else {
        let currentGallery = [];
        try {
          currentGallery = JSON.parse(formData.gallery_information || '[]');
          if (!Array.isArray(currentGallery)) currentGallery = [];
        } catch {
          currentGallery = [];
        }
        for (const file of files) {
          const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
          const path = `colleges/${slug}/gallery/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
          const { error } = await supabase.storage.from('college-media').upload(path, file, { upsert: true });
          if (error) throw error;
          const { data } = supabase.storage.from('college-media').getPublicUrl(path);
          currentGallery.push({ url: data.publicUrl, category: galleryCategory || 'Main campus', caption: '' });
        }
        setFormData((prev) => ({ ...prev, gallery_information: JSON.stringify(currentGallery, null, 2) }));
      }
    } catch (err) {
      alert('Upload failed: ' + err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        college_id: formData.college_id ? Number(formData.college_id) : null,
        college_name: formData.college_name.trim(),
        short_name: formData.short_name?.trim() || null,
        slug: slugify(formData.slug || formData.college_name),
        college_type: formData.college_type || null,
        ownership: formData.ownership || null,
        establishment_year: formData.establishment_year ? Number(formData.establishment_year) : null,
        mbbs_annual_intake: formData.mbbs_annual_intake ? Number(formData.mbbs_annual_intake) : null,
        mbbs_duration: formData.mbbs_duration?.trim() || null,
        admission_exam: formData.admission_exam?.trim() || null,
        affiliated_university: formData.affiliated_university?.trim() || null,
        address: formData.address?.trim() || null,
        city: formData.city?.trim() || null,
        state: formData.state || null,
        country: formData.country?.trim() || 'India',
        pincode: formData.pincode?.trim() || null,
        contact_number: formData.contact_number?.trim() || null,
        email: formData.email?.trim() || null,
        official_website: formData.official_website?.trim() || null,
        college_image: formData.college_image?.trim() || null,
        description: formData.description?.trim() || null,
        seo_title: formData.seo_title?.trim() || null,
        meta_description: formData.meta_description?.trim() || null,
        verification_status: formData.verification_status,
        publication_status: formData.publication_status,
        last_verified_at: formData.verification_status === 'verified' ? new Date().toISOString() : null,
      };

      for (const { key, label, def } of JSON_SECTION_FIELDS) {
        try {
          payload[key] = JSON.parse(formData[key] || def);
        } catch {
          throw new Error(`Invalid JSON in "${label}"`);
        }
      }

      if (formData.id) {
        const { error } = await supabase.from('college_information').update(payload).eq('id', formData.id);
        if (error) throw error;
      } else {
        const { data: inserted, error } = await supabase.from('college_information').insert([payload]).select('id').single();
        if (error) throw error;
        if (inserted?.id) {
          setFormData((prev) => ({ ...prev, id: inserted.id }));
        }
      }

      setShowModal(false);
      fetchColleges();
    } catch (err) {
      alert(err.message || 'Failed to save college');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCutoff = async () => {
    if (!formData.id) {
      alert('Please save the college basic details first before adding cutoff records.');
      return;
    }
    const payload = {
      college_id: formData.id,
      course: newCutoff.course.trim() || 'MBBS',
      academic_year: Number(newCutoff.academic_year),
      counselling_authority: newCutoff.counselling_authority.trim() || 'MCC',
      quota: newCutoff.quota.trim() || 'All India',
      campus: newCutoff.campus?.trim() || '',
      examination: newCutoff.examination?.trim() || 'NEET UG',
      category: newCutoff.category,
      final_closing_rank: newCutoff.final_closing_rank ? Number(newCutoff.final_closing_rank) : null,
      verification_status: newCutoff.verification_status,
      verified_at: newCutoff.verification_status === 'verified' ? new Date().toISOString() : null,
      notes: newCutoff.notes?.trim() || null,
    };

    const { error } = await supabase
      .from('college_cutoffs')
      .upsert([payload], { onConflict: 'college_id,course,academic_year,counselling_authority,quota,campus,category' });

    if (error) {
      alert('Failed to save cutoff: ' + error.message);
      return;
    }
    setNewCutoff((prev) => ({ ...prev, final_closing_rank: '', notes: '' }));
    fetchCutoffs(formData.id);
  };

  const handleDeleteCutoff = async (cutoffId) => {
    if (!window.confirm('Delete this final closing AIR cutoff record?')) return;
    const { error } = await supabase.from('college_cutoffs').delete().eq('id', cutoffId);
    if (error) { alert('Delete failed: ' + error.message); return; }
    fetchCutoffs(formData.id);
  };

  const togglePublish = async (item) => {
    const nextStatus = item.publication_status === 'published' ? 'draft' : 'published';
    const { error } = await supabase.from('college_information').update({ publication_status: nextStatus }).eq('id', item.id);
    if (error) { alert('Failed: ' + error.message); return; }
    fetchColleges();
  };

  const toggleVerification = async (item) => {
    const nextVer = item.verification_status === 'verified' ? 'pending_review' : 'verified';
    const { error } = await supabase
      .from('college_information')
      .update({ verification_status: nextVer, last_verified_at: nextVer === 'verified' ? new Date().toISOString() : null })
      .eq('id', item.id);
    if (error) { alert('Failed: ' + error.message); return; }
    fetchColleges();
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.college_name}"? This cannot be undone.`)) return;
    const { error } = await supabase.from('college_information').delete().eq('id', item.id);
    if (error) { alert('Delete failed: ' + error.message); return; }
    fetchColleges();
  };

  const filtered = colleges.filter((c) => {
    const matchStatus = statusFilter === 'all' || c.publication_status === statusFilter;
    const q = searchTerm.toLowerCase();
    const matchSearch =
      !q ||
      (c.college_name || '').toLowerCase().includes(q) ||
      (c.city || '').toLowerCase().includes(q) ||
      (c.state || '').toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f8fafc' }}>
      <Sidebar />
      <div style={{ flex: 1, marginLeft: '240px', padding: '0 32px 32px' }}>
        <Header title="College Information" subtitle="Manage medical, dental, AYUSH & veterinary college profiles and NEET final cutoffs" />

        <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0 12px', minWidth: '260px', flex: 1, maxWidth: '400px' }}>
              <Search size={16} color="#64748b" />
              <input
                type="text"
                placeholder="Search by college, city, or state..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ border: 'none', outline: 'none', height: '40px', width: '100%', fontSize: '14px' }}
              />
            </div>

            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ height: '42px', padding: '0 12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '14px' }}>
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Drafts</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button onClick={fetchColleges} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button onClick={openNew} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #581C87, #7B2FF7)', color: '#fff', cursor: 'pointer', fontSize: '14px', fontWeight: 600 }}>
              <Plus size={18} /> Add College
            </button>
          </div>
        </div>

        {errorMsg && (
          <div style={{ marginTop: '16px', padding: '14px 18px', background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: '12px', fontSize: '14px' }}>
            {errorMsg}
          </div>
        )}

        <div style={{ marginTop: '20px', background: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <th style={{ padding: '14px 18px', fontSize: '13px', color: '#475569' }}>College</th>
                <th style={{ padding: '14px 18px', fontSize: '13px', color: '#475569' }}>Type / Ownership</th>
                <th style={{ padding: '14px 18px', fontSize: '13px', color: '#475569' }}>Location</th>
                <th style={{ padding: '14px 18px', fontSize: '13px', color: '#475569' }}>Verification</th>
                <th style={{ padding: '14px 18px', fontSize: '13px', color: '#475569' }}>Publication</th>
                <th style={{ padding: '14px 18px', fontSize: '13px', color: '#475569', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6" style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>Loading college records...</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ padding: '48px 24px', textAlign: 'center', color: '#64748b' }}>
                    <Building2 size={32} style={{ margin: '0 auto 10px', color: '#7B2FF7', opacity: 0.7 }} />
                    <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>No college information records found</div>
                  </td>
                </tr>
              ) : filtered.map((item) => (
                <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '14px 18px' }}>
                    <div style={{ fontWeight: 600, color: '#0f172a' }}>{item.college_name}</div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>/colleges/{item.slug}</div>
                  </td>
                  <td style={{ padding: '14px 18px', fontSize: '13px', color: '#334155' }}>
                    {item.college_type || '--'} • {item.ownership || '--'}
                  </td>
                  <td style={{ padding: '14px 18px', fontSize: '13px', color: '#334155' }}>
                    {[item.city, item.state].filter(Boolean).join(', ') || '--'}
                  </td>
                  <td style={{ padding: '14px 18px', fontSize: '12px' }}>
                    <span style={{ padding: '4px 10px', borderRadius: '999px', background: item.verification_status === 'verified' ? '#dcfce7' : '#fef3c7', color: item.verification_status === 'verified' ? '#166534' : '#b45309', fontWeight: 600 }}>
                      {item.verification_status === 'pending_review' ? 'Pending Verification' : item.verification_status}
                    </span>
                  </td>
                  <td style={{ padding: '14px 18px', fontSize: '12px' }}>
                    <span style={{ padding: '4px 10px', borderRadius: '999px', background: item.publication_status === 'published' ? '#f3e8ff' : '#f1f5f9', color: item.publication_status === 'published' ? '#581c87' : '#475569', fontWeight: 700 }}>
                      {item.publication_status}
                    </span>
                  </td>
                  <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '8px' }}>
                      <button onClick={() => toggleVerification(item)} title="Toggle Verified / Pending" style={actionBtnStyle}>
                        <ShieldCheck size={15} color={item.verification_status === 'verified' ? '#16a34a' : '#d97706'} />
                      </button>
                      <button onClick={() => togglePublish(item)} title={item.publication_status === 'published' ? 'Unpublish to Draft' : 'Publish'} style={actionBtnStyle}>
                        {item.publication_status === 'published' ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                      <button onClick={() => openEdit(item)} title="Edit" style={actionBtnStyle}>
                        <Edit2 size={15} />
                      </button>
                      <button onClick={() => handleDelete(item)} title="Delete" style={{ ...actionBtnStyle, borderColor: '#fecaca', background: '#fef2f2', color: '#dc2626' }}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showModal && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
            <div style={{ background: '#fff', width: '100%', maxWidth: '940px', maxHeight: '92vh', borderRadius: '18px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div style={{ padding: '16px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ fontSize: '18px', fontWeight: 700 }}>{formData.id ? `Edit: ${formData.college_name}` : 'Add College Information'}</h2>
                <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} /></button>
              </div>

              <div style={{ display: 'flex', gap: '8px', padding: '10px 24px', borderBottom: '1px solid #f1f5f9', background: '#f8fafc', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => setActiveTab('basic')} style={tabBtnStyle(activeTab === 'basic')}>Basic, Overview & SEO</button>
                <button type="button" onClick={() => setActiveTab('cutoffs')} style={tabBtnStyle(activeTab === 'cutoffs')}>NEET Final Cutoffs (AIR)</button>
                <button type="button" onClick={() => setActiveTab('sections')} style={tabBtnStyle(activeTab === 'sections')}>Profile Sections (JSON)</button>
              </div>

              <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
                {activeTab === 'cutoffs' ? (
                  <div>
                    <div style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', padding: '10px 14px', borderRadius: '10px', fontSize: '13px', marginBottom: '16px' }}>
                      Store only <strong>Final Closing AIR</strong> per year, quota, and category. Do not add round-wise records.
                    </div>
                    {!formData.id ? (
                      <p style={{ color: '#64748b' }}>Save the college basic details first to manage its `college_cutoffs` records.</p>
                    ) : (
                      <>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '10px', marginBottom: '16px', background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                          <div>
                            <label style={{ fontSize: '11.5px', fontWeight: 600 }}>Course</label>
                            <input value={newCutoff.course} onChange={(e) => setNewCutoff({ ...newCutoff, course: e.target.value })} style={inputStyle} />
                          </div>
                          <div>
                            <label style={{ fontSize: '11.5px', fontWeight: 600 }}>Academic Year</label>
                            <input type="number" value={newCutoff.academic_year} onChange={(e) => setNewCutoff({ ...newCutoff, academic_year: e.target.value })} style={inputStyle} />
                          </div>
                          <div>
                            <label style={{ fontSize: '11.5px', fontWeight: 600 }}>Quota</label>
                            <select value={newCutoff.quota} onChange={(e) => setNewCutoff({ ...newCutoff, quota: e.target.value, counselling_authority: e.target.value.includes('Gujarat') ? 'ACPUGMEC' : (e.target.value === 'All India' ? 'MCC' : 'MCC AIQ') })} style={inputStyle}>
                              <option value="All India">All India</option>
                              <option value="All India Quota (15%)">All India Quota (15%)</option>
                              <option value="Gujarat State Quota (85%)">Gujarat State Quota (85%)</option>
                            </select>
                          </div>
                          <div>
                            <label style={{ fontSize: '11.5px', fontWeight: 600 }}>Campus (optional)</label>
                            <input value={newCutoff.campus} onChange={(e) => setNewCutoff({ ...newCutoff, campus: e.target.value })} style={inputStyle} placeholder="e.g. Puducherry" />
                          </div>
                          <div>
                            <label style={{ fontSize: '11.5px', fontWeight: 600 }}>Counselling Authority</label>
                            <input value={newCutoff.counselling_authority} onChange={(e) => setNewCutoff({ ...newCutoff, counselling_authority: e.target.value })} style={inputStyle} placeholder="MCC" />
                          </div>
                          <div>
                            <label style={{ fontSize: '11.5px', fontWeight: 600 }}>Examination</label>
                            <input value={newCutoff.examination} onChange={(e) => setNewCutoff({ ...newCutoff, examination: e.target.value })} style={inputStyle} placeholder="NEET UG" />
                          </div>
                          <div>
                            <label style={{ fontSize: '11.5px', fontWeight: 600 }}>Category</label>
                            <select value={newCutoff.category} onChange={(e) => setNewCutoff({ ...newCutoff, category: e.target.value })} style={inputStyle}>
                              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                          </div>
                          <div>
                            <label style={{ fontSize: '11.5px', fontWeight: 600 }}>Final Closing AIR (blank if pending)</label>
                            <input type="number" value={newCutoff.final_closing_rank} onChange={(e) => setNewCutoff({ ...newCutoff, final_closing_rank: e.target.value })} style={inputStyle} placeholder="e.g. 407" />
                          </div>
                          <div>
                            <label style={{ fontSize: '11.5px', fontWeight: 600 }}>Verification</label>
                            <select value={newCutoff.verification_status} onChange={(e) => setNewCutoff({ ...newCutoff, verification_status: e.target.value })} style={inputStyle}>
                              <option value="pending_verification">Pending Verification</option>
                              <option value="reported_unverified">Reported (Verify)</option>
                              <option value="verified">Verified</option>
                            </select>
                          </div>
                          <div style={{ gridColumn: 'span 3', display: 'flex', alignItems: 'flex-end', gap: '8px' }}>
                            <input value={newCutoff.notes} onChange={(e) => setNewCutoff({ ...newCutoff, notes: e.target.value })} style={{ ...inputStyle, flex: 1 }} placeholder="Verification note (optional)" />
                            <button type="button" onClick={handleAddCutoff} style={{ height: '38px', padding: '0 14px', borderRadius: '8px', border: 'none', background: '#581C87', color: '#fff', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>Save Cutoff</button>
                          </div>
                        </div>

                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', border: '1px solid #e2e8f0' }}>
                          <thead>
                            <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                              <th style={{ padding: '10px' }}>Year</th>
                              <th style={{ padding: '10px' }}>Campus</th>
                              <th style={{ padding: '10px' }}>Quota</th>
                              <th style={{ padding: '10px' }}>Category</th>
                              <th style={{ padding: '10px' }}>Final Closing AIR</th>
                              <th style={{ padding: '10px' }}>Status</th>
                              <th style={{ padding: '10px', textAlign: 'right' }}>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {cutoffsLoading ? (
                              <tr><td colSpan="7" style={{ padding: '16px', textAlign: 'center' }}>Loading cutoffs...</td></tr>
                            ) : cutoffs.length === 0 ? (
                              <tr><td colSpan="7" style={{ padding: '16px', textAlign: 'center', color: '#64748b' }}>No cutoff records yet.</td></tr>
                            ) : cutoffs.map((row) => (
                              <tr key={row.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                <td style={{ padding: '10px', fontWeight: 600 }}>{row.academic_year}</td>
                                <td style={{ padding: '10px' }}>{row.campus || '--'}</td>
                                <td style={{ padding: '10px' }}>{row.quota}</td>
                                <td style={{ padding: '10px' }}>{row.category}</td>
                                <td style={{ padding: '10px', fontWeight: 700 }}>{row.final_closing_rank ? `AIR ${row.final_closing_rank}` : '-'}</td>
                                <td style={{ padding: '10px' }}>{row.verification_status}</td>
                                <td style={{ padding: '10px', textAlign: 'right' }}>
                                  <button type="button" onClick={() => handleDeleteCutoff(row.id)} style={{ border: 'none', background: 'none', color: '#dc2626', cursor: 'pointer' }}><Trash2 size={14} /></button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </>
                    )}
                  </div>
                ) : (
                  <form id="college-admin-form" onSubmit={handleSave}>
                    {activeTab === 'basic' ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
                        <div style={{ gridColumn: '1 / -1' }}>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>College Name *</label>
                          <input required value={formData.college_name} onChange={(e) => setFormData({ ...formData, college_name: e.target.value, slug: formData.id ? formData.slug : slugify(e.target.value) })} style={inputStyle} />
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Short Name</label>
                          <input value={formData.short_name || ''} onChange={(e) => setFormData({ ...formData, short_name: e.target.value })} style={inputStyle} />
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Slug *</label>
                          <input required value={formData.slug} onChange={(e) => setFormData({ ...formData, slug: slugify(e.target.value) })} style={inputStyle} />
                        </div>
                        <div style={{ gridColumn: '1 / -1' }}>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Link to Preference Maker Record (optional)</label>
                          <select value={formData.college_id} onChange={(e) => setFormData({ ...formData, college_id: e.target.value })} style={inputStyle}>
                            <option value="">-- None --</option>
                            {prefColleges.map((p) => <option key={p.id} value={p.id}>{p.college_name} ({p.state})</option>)}
                          </select>
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>College Type</label>
                          <select value={formData.college_type || ''} onChange={(e) => setFormData({ ...formData, college_type: e.target.value })} style={inputStyle}>
                            <option value="">Select</option>
                            {COLLEGE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                          </select>
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Ownership</label>
                          <select value={formData.ownership || ''} onChange={(e) => setFormData({ ...formData, ownership: e.target.value })} style={inputStyle}>
                            <option value="">Select</option>
                            {OWNERSHIP_TYPES.map((o) => <option key={o} value={o}>{o}</option>)}
                          </select>
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Established Year</label>
                          <input type="number" value={formData.establishment_year} onChange={(e) => setFormData({ ...formData, establishment_year: e.target.value })} style={inputStyle} />
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>MBBS Annual Intake</label>
                          <input type="number" value={formData.mbbs_annual_intake} onChange={(e) => setFormData({ ...formData, mbbs_annual_intake: e.target.value })} style={inputStyle} />
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>MBBS Duration</label>
                          <input value={formData.mbbs_duration || ''} onChange={(e) => setFormData({ ...formData, mbbs_duration: e.target.value })} style={inputStyle} />
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Admission Exam</label>
                          <input value={formData.admission_exam || ''} onChange={(e) => setFormData({ ...formData, admission_exam: e.target.value })} style={inputStyle} />
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Affiliated University</label>
                          <input value={formData.affiliated_university || ''} onChange={(e) => setFormData({ ...formData, affiliated_university: e.target.value })} style={inputStyle} />
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>City</label>
                          <input value={formData.city || ''} onChange={(e) => setFormData({ ...formData, city: e.target.value })} style={inputStyle} />
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>State</label>
                          <select value={formData.state || ''} onChange={(e) => setFormData({ ...formData, state: e.target.value })} style={inputStyle}>
                            <option value="">Select State</option>
                            {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Contact Phone</label>
                          <input value={formData.contact_number || ''} onChange={(e) => setFormData({ ...formData, contact_number: e.target.value })} style={inputStyle} />
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Email</label>
                          <input type="email" value={formData.email || ''} onChange={(e) => setFormData({ ...formData, email: e.target.value })} style={inputStyle} />
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Official Website</label>
                          <input type="url" value={formData.official_website || ''} onChange={(e) => setFormData({ ...formData, official_website: e.target.value })} style={inputStyle} />
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Publication Status</label>
                          <select value={formData.publication_status} onChange={(e) => setFormData({ ...formData, publication_status: e.target.value })} style={inputStyle}>
                            <option value="draft">Draft</option>
                            <option value="published">Published</option>
                            <option value="archived">Archived</option>
                          </select>
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Verification Status</label>
                          <select value={formData.verification_status} onChange={(e) => setFormData({ ...formData, verification_status: e.target.value })} style={inputStyle}>
                            <option value="unverified">Unverified</option>
                            <option value="pending_review">Pending Verification</option>
                            <option value="verified">Verified</option>
                            <option value="needs_update">Needs Update</option>
                          </select>
                        </div>
                        <div style={{ gridColumn: '1 / -1' }}>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>College Hero Image</label>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <input value={formData.college_image || ''} onChange={(e) => setFormData({ ...formData, college_image: e.target.value })} style={{ ...inputStyle, flex: 1 }} placeholder="https://..." />
                            <label style={{ padding: '9px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', cursor: 'pointer', fontSize: '12px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              <Upload size={14} /> {uploading ? 'Uploading...' : 'Upload'}
                              <input type="file" accept="image/*" hidden onChange={(e) => handleImageUpload(e, 'hero')} />
                            </label>
                          </div>
                        </div>
                        <div style={{ gridColumn: '1 / -1' }}>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Upload Gallery Images</label>
                          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: '4px', flexWrap: 'wrap' }}>
                            <select value={galleryCategory} onChange={(e) => setGalleryCategory(e.target.value)} style={{ ...inputStyle, width: 'auto', minWidth: '180px', marginTop: 0 }}>
                              {GALLERY_CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                            </select>
                            <input type="file" accept="image/*" multiple onChange={(e) => handleImageUpload(e, 'gallery')} style={{ display: 'block', fontSize: '13px' }} />
                          </div>
                        </div>
                        <div style={{ gridColumn: '1 / -1' }}>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Address</label>
                          <input value={formData.address || ''} onChange={(e) => setFormData({ ...formData, address: e.target.value })} style={inputStyle} />
                        </div>
                        <div style={{ gridColumn: '1 / -1' }}>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Overview / Description</label>
                          <textarea rows={4} value={formData.description || ''} onChange={(e) => setFormData({ ...formData, description: e.target.value })} style={{ ...inputStyle, height: 'auto', padding: '10px 12px' }} />
                        </div>
                        <div style={{ gridColumn: '1 / -1' }}>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>SEO Title</label>
                          <input value={formData.seo_title || ''} onChange={(e) => setFormData({ ...formData, seo_title: e.target.value })} style={inputStyle} />
                        </div>
                        <div style={{ gridColumn: '1 / -1' }}>
                          <label style={{ fontSize: '12px', fontWeight: 600 }}>Meta Description</label>
                          <textarea rows={2} value={formData.meta_description || ''} onChange={(e) => setFormData({ ...formData, meta_description: e.target.value })} style={{ ...inputStyle, height: 'auto', padding: '8px 10px' }} />
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '12px' }}>
                        {JSON_SECTION_FIELDS.map(({ key, label }) => (
                          <div key={key}>
                            <label style={{ fontSize: '12px', fontWeight: 600 }}>{label}</label>
                            <textarea
                              rows={3}
                              value={formData[key]}
                              onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                              style={{ ...inputStyle, height: 'auto', padding: '8px 10px', fontFamily: 'monospace', fontSize: '12px' }}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </form>
                )}
              </div>

              <div style={{ padding: '14px 24px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '10px', background: '#f8fafc' }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}>Close</button>
                {activeTab !== 'cutoffs' && (
                  <button type="submit" form="college-admin-form" disabled={saving || uploading} style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', background: '#581C87', color: '#fff', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <CheckCircle2 size={16} /> {saving ? 'Saving...' : 'Save College'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const actionBtnStyle = {
  padding: '7px 10px',
  borderRadius: '8px',
  border: '1px solid #e2e8f0',
  background: '#fff',
  cursor: 'pointer',
};

const tabBtnStyle = (active) => ({
  padding: '7px 14px',
  borderRadius: '8px',
  border: 'none',
  cursor: 'pointer',
  fontWeight: 600,
  fontSize: '13px',
  background: active ? '#581C87' : '#e2e8f0',
  color: active ? '#fff' : '#334155',
});

const inputStyle = {
  width: '100%',
  height: '38px',
  padding: '0 10px',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  fontSize: '13.5px',
  marginTop: '4px',
  outline: 'none',
};
