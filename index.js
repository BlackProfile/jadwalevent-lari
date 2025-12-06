import React, { useState, useEffect, useRef } from 'react';
import { 
  Calendar, 
  MapPin, 
  Plus, 
  Trash2, 
  Trophy, 
  Clock, 
  TrendingUp, 
  X, 
  CheckCircle, 
  Info, 
  Sparkles, 
  Loader, 
  Dumbbell, 
  BrainCircuit, 
  MessageSquare,
  Utensils,
  CloudSun,
  Share2,
  Download,
  Calculator,
  ListChecks,
  Camera,
  ChevronRight,
  AlertTriangle
} from 'lucide-react';

const RaceReminderApp = () => {
  // --- STATE MANAGEMENT ---
  const [races, setRaces] = useState(() => {
    const savedRaces = localStorage.getItem('myRaces');
    return savedRaces ? JSON.parse(savedRaces) : [
      {
        id: 1,
        name: "Jakarta Marathon 2025",
        date: "2025-10-26T05:00",
        distance: "42.195",
        location: "Jakarta, Indonesia",
        targetTime: "04:30:00",
        checklist: [] 
      }
    ];
  });

  const [toasts, setToasts] = useState([]);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Modals State
  const [showForm, setShowForm] = useState(false);
  const [showPaceCalc, setShowPaceCalc] = useState(false);
  const [showShareModal, setShowShareModal] = useState(null); 
  const [showChecklistModal, setShowChecklistModal] = useState(null); // Stores race object (as initial trigger)
  
  // NEW: State untuk konfirmasi hapus (pengganti window.confirm)
  const [deleteId, setDeleteId] = useState(null); 

  // AI State
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [selectedRaceForAI, setSelectedRaceForAI] = useState(null);
  const [aiResponse, setAiResponse] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiActiveTab, setAiActiveTab] = useState('plan'); 

  // Form State
  const [newRace, setNewRace] = useState({
    name: '',
    date: '',
    time: '06:00',
    distance: '10',
    location: '',
    targetTime: ''
  });

  // --- DERIVED STATE FOR CHECKLIST MODAL ---
  // Fix: Cari data race terbaru berdasarkan ID dari modal yang sedang terbuka.
  // Ini memastikan tampilan checklist selalu sync dengan state utama 'races'.
  const activeChecklistRace = showChecklistModal 
    ? races.find(r => r.id === showChecklistModal.id) 
    : null;

  // --- EFFECTS ---
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    localStorage.setItem('myRaces', JSON.stringify(races));
  }, [races]);

  // --- UTILS ---
  const showToast = (message, type = 'success') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3000);
  };

  const getTimeRemaining = (raceDateStr) => {
    const total = Date.parse(raceDateStr) - Date.parse(new Date());
    const seconds = Math.floor((total / 1000) % 60);
    const minutes = Math.floor((total / 1000 / 60) % 60);
    const hours = Math.floor((total / (1000 * 60 * 60)) % 24);
    const days = Math.floor(total / (1000 * 60 * 60 * 24));
    return { total, days, hours, minutes, seconds };
  };

  const formatDate = (dateString) => {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString('id-ID', options);
  };

  // --- FEATURE: ICS CALENDAR EXPORT ---
  const downloadICS = (race) => {
    const dateObj = new Date(race.date);
    const formatDateICS = (date) => {
      return date.toISOString().replace(/-|:|\.\d+/g, '');
    };
    
    const start = formatDateICS(dateObj);
    const end = formatDateICS(new Date(dateObj.getTime() + 4 * 60 * 60 * 1000)); 

    const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
SUMMARY:Lari: ${race.name}
DTSTART:${start}
DTEND:${end}
DESCRIPTION:Target: ${race.targetTime || 'Finish Strong'} | Jarak: ${race.distance}KM
LOCATION:${race.location}
END:VEVENT
END:VCALENDAR`;

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', `${race.name.replace(/\s+/g, '_')}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Jadwal berhasil diunduh ke kalender!');
  };

  // --- FEATURE: GEMINI AI ---
  const callGeminiAPI = async (promptType, raceOverride = null) => {
    const raceToUse = raceOverride || selectedRaceForAI;
    if (!raceToUse) return;

    setIsAiLoading(true);
    setAiResponse('');
    setAiError('');
    setAiActiveTab(promptType);

    const apiKey = ""; 
    
    const raceDetails = `Lomba: ${raceToUse.name}, Jarak: ${raceToUse.distance}km, Lokasi: ${raceToUse.location}, Tanggal: ${formatDate(raceToUse.date)}, Target Waktu: ${raceToUse.targetTime || 'Finish Strong'}.`;
    const today = `Hari ini tanggal: ${new Date().toLocaleDateString('id-ID')}.`;
    
    let prompt = "";
    
    switch (promptType) {
      case 'plan':
        prompt = `Bertindaklah sebagai pelatih lari. ${raceDetails} ${today}. Buatkan rencana latihan mingguan singkat (bullet points) untuk persiapan lomba ini mengingat sisa waktu. Fokus pada peningkatan stamina. Gunakan Bahasa Indonesia.`;
        break;
      case 'strategy':
        prompt = `Bertindaklah sebagai ahli strategi lari. ${raceDetails}. Berikan 3-5 strategi kunci (pacing, mental). Gunakan Bahasa Indonesia.`;
        break;
      case 'nutrition':
        prompt = `Bertindaklah sebagai ahli nutrisi olahraga. ${raceDetails}. Buatkan rencana makan singkat untuk H-3 (Carbo Loading) dan rekomendasi sarapan di hari lomba agar perut aman. Gunakan Bahasa Indonesia.`;
        break;
      case 'weather':
        prompt = `Bertindaklah sebagai asisten lari. ${raceDetails}. Perkirakan cuaca rata-rata di lokasi tersebut pada bulan tersebut. Sarankan outfit lari yang tepat (baju, topi, sunscreen, dll) berdasarkan perkiraan cuaca dan jarak lari. Gunakan Bahasa Indonesia.`;
        break;
      case 'motivation':
        prompt = `Berikan pidato motivasi singkat yang sangat emosional dan membakar semangat untuk pelari di ${raceDetails}.`;
        break;
      case 'checklist':
        prompt = `Buatkan daftar barang bawaan (checklist) penting untuk lari dengan jarak ${raceToUse.distance}km. Hanya sebutkan itemnya saja, dipisahkan koma. Jangan ada teks lain. Contoh: Sepatu Lari, BIB, Gel, Topi.`;
        break;
      default:
        break;
    }

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        }
      );

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (text) {
        setAiResponse(text);
      } else {
        throw new Error("No response");
      }
    } catch (err) {
      setAiError('Gagal menghubungi Coach AI. Coba lagi nanti.');
    } finally {
      setIsAiLoading(false);
    }
  };

  // --- CRUD OPERATIONS ---
  const handleAddRace = (e) => {
    e.preventDefault();
    if (!newRace.name || !newRace.date) return;
    const fullDate = `${newRace.date}T${newRace.time}`;
    const raceToAdd = {
      id: Date.now(),
      name: newRace.name,
      date: fullDate,
      distance: newRace.distance,
      location: newRace.location,
      targetTime: newRace.targetTime,
      checklist: [] 
    };
    setRaces([...races, raceToAdd]);
    setShowForm(false);
    setNewRace({ name: '', date: '', time: '06:00', distance: '10', location: '', targetTime: '' });
    showToast('Jadwal lari disimpan!');
  };

  // Trigger modal konfirmasi
  const confirmDelete = (e, id) => {
    e.stopPropagation(); // Mencegah klik tembus ke elemen lain
    setDeleteId(id);
  };

  // Eksekusi hapus setelah konfirmasi
  const executeDelete = () => {
    if (deleteId) {
        setRaces(races.filter(race => race.id !== deleteId));
        showToast('Jadwal dihapus.', 'info');
        setDeleteId(null);
    }
  };

  // --- CHECKLIST LOGIC ---
  const toggleChecklistItem = (raceId, itemText) => {
    setRaces(races.map(r => {
      if (r.id === raceId) {
        const existingItem = (r.checklist || []).find(i => i.text === itemText);
        let newChecklist;
        if (existingItem) {
          newChecklist = r.checklist.map(i => i.text === itemText ? {...i, checked: !i.checked} : i);
        } else {
          newChecklist = [...(r.checklist || []), { text: itemText, checked: false }];
        }
        return { ...r, checklist: newChecklist };
      }
      return r;
    }));
  };

  const addChecklistItem = (raceId, text) => {
    if (!text) return;
    setRaces(races.map(r => {
      if (r.id === raceId) {
        return { ...r, checklist: [...(r.checklist || []), { text, checked: false }] };
      }
      return r;
    }));
  };
  
  const generateAIChecklist = async (race) => {
     setIsAiLoading(true);
     const apiKey = "";
     const prompt = `List 8 barang terpenting untuk dibawa saat lomba lari ${race.distance}km. Format response: JSON Array of strings. Contoh: ["Sepatu", "BIB"]. Tanpa markdown.`;
     
     try {
       const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        }
      );
      const data = await response.json();
      let text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      text = text.replace(/```json/g, '').replace(/```/g, '').trim();
      
      const items = JSON.parse(text);
      if (Array.isArray(items)) {
        setRaces(races.map(r => {
            if (r.id === race.id) {
                const currentTexts = (r.checklist || []).map(c => c.text);
                const newItems = items.filter(i => !currentTexts.includes(i)).map(i => ({ text: i, checked: false }));
                return { ...r, checklist: [...(r.checklist || []), ...newItems] };
            }
            return r;
        }));
        showToast('Checklist dibuat oleh AI!');
      }
     } catch (e) {
         showToast('Gagal generate checklist', 'info');
     } finally {
         setIsAiLoading(false);
     }
  };

  // --- SORTING ---
  const sortedRaces = [...races].sort((a, b) => new Date(a.date) - new Date(b.date));
  const upcomingRaces = sortedRaces.filter(race => new Date(race.date) > new Date());
  const nextRace = upcomingRaces.length > 0 ? upcomingRaces[0] : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans pb-24 relative overflow-hidden">
      
      {/* --- TOASTS --- */}
      <div className="fixed top-4 right-4 z-[70] flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div key={toast.id} className={`pointer-events-auto animate-slide-in-right flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border ${toast.type === 'success' ? 'bg-white border-green-200' : 'bg-white border-slate-200'}`}>
            {toast.type === 'success' ? <CheckCircle className="w-5 h-5 text-green-600" /> : <Info className="w-5 h-5 text-slate-600" />}
            <div>
              <p className="font-semibold text-sm">{toast.type === 'success' ? 'Sukses' : 'Info'}</p>
              <p className="text-xs text-slate-500">{toast.message}</p>
            </div>
          </div>
        ))}
      </div>

      {/* --- HEADER --- */}
      <header className="bg-gradient-to-r from-orange-600 to-rose-600 text-white p-6 shadow-lg rounded-b-3xl relative z-10">
        <div className="flex justify-between items-center max-w-lg mx-auto">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <TrendingUp className="w-6 h-6" /> LariKu
            </h1>
            <p className="text-orange-100 text-sm mt-1">Jadwal & Target Lari Anda</p>
          </div>
          <div className="flex gap-2">
            <button 
                onClick={() => setShowPaceCalc(true)} 
                className="bg-white/20 p-2 rounded-full hover:bg-white/30 transition text-white"
                title="Kalkulator Pace"
            >
                <Calculator className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto p-4 space-y-6 relative z-0">
        
        {/* --- HERO: NEXT RACE --- */}
        {nextRace ? (
          <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-100 relative group">
            <div className="bg-slate-900 text-white p-4 text-center relative overflow-hidden">
               <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:animate-shimmer"></div>
              <span className="text-xs font-uppercase tracking-widest text-orange-400 font-bold">LOMBA BERIKUTNYA</span>
              <h2 className="text-xl font-bold mt-1">{nextRace.name}</h2>
            </div>
            
            <div className="p-6">
              <div className="flex justify-center gap-4 mb-6">
                <CountdownUnit value={getTimeRemaining(nextRace.date).days} label="HARI" />
                <CountdownUnit value={getTimeRemaining(nextRace.date).hours} label="JAM" />
                <CountdownUnit value={getTimeRemaining(nextRace.date).minutes} label="MENIT" />
                <CountdownUnit value={getTimeRemaining(nextRace.date).seconds} label="DETIK" />
              </div>

              {/* Action Bar */}
              <div className="grid grid-cols-4 gap-2 border-t pt-4">
                 <ActionButton icon={<Sparkles className="w-4 h-4" />} label="Coach" onClick={() => { setSelectedRaceForAI(nextRace); setAiResponse(''); setAiModalOpen(true); }} color="text-indigo-600 bg-indigo-50" />
                 <ActionButton icon={<ListChecks className="w-4 h-4" />} label="Barang" onClick={() => setShowChecklistModal(nextRace)} color="text-emerald-600 bg-emerald-50" />
                 <ActionButton icon={<Download className="w-4 h-4" />} label="Kalender" onClick={() => downloadICS(nextRace)} color="text-slate-600 bg-slate-50" />
                 <ActionButton icon={<Share2 className="w-4 h-4" />} label="Share" onClick={() => setShowShareModal(nextRace)} color="text-pink-600 bg-pink-50" />
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white p-8 rounded-2xl shadow-md text-center border border-slate-100">
            <div className="bg-orange-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
              <Trophy className="w-8 h-8 text-orange-500" />
            </div>
            <h3 className="text-lg font-bold text-slate-800">Belum ada lomba</h3>
            <p className="text-slate-500 text-sm mt-2">Tambahkan jadwal untuk memulai!</p>
          </div>
        )}

        {/* --- UPCOMING LIST --- */}
        <div>
          <h3 className="font-bold text-lg text-slate-700 mb-3 flex items-center gap-2">
            <Calendar className="w-5 h-5" /> Jadwal Mendatang
          </h3>
          
          <div className="space-y-3">
            {upcomingRaces.length > 0 ? (
              upcomingRaces.map((race) => (
                <div key={race.id} className={`bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex flex-col gap-3 ${race.id === nextRace?.id ? 'ring-2 ring-orange-400' : ''}`}>
                  <div className="flex justify-between items-start">
                    <div className="flex-1 cursor-pointer" onClick={() => setShowChecklistModal(race)}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">{race.distance}K</span>
                        <h4 className="font-bold text-slate-800">{race.name}</h4>
                      </div>
                      <p className="text-sm text-slate-500 flex items-center gap-1 mb-1">
                        <Clock className="w-3 h-3" /> {formatDate(race.date)}
                      </p>
                      <div className="flex items-center gap-3">
                          {race.targetTime && (
                            <p className="text-xs text-orange-600 font-medium">Target: {race.targetTime}</p>
                          )}
                          <p className="text-xs text-slate-400 font-medium flex items-center gap-1">
                             <ListChecks className="w-3 h-3" /> {(race.checklist || []).filter(i => i.checked).length}/{(race.checklist || []).length} Item
                          </p>
                      </div>
                    </div>
                    {/* BUTTON HAPUS DIPERBAIKI: Menggunakan confirmDelete, bukan handleDelete langsung */}
                    <button onClick={(e) => confirmDelete(e, race.id)} className="text-slate-300 hover:text-red-500 transition p-2">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  
                  {/* Quick Actions for List Items */}
                  <div className="flex gap-2 justify-end border-t border-slate-50 pt-2">
                    <button onClick={() => downloadICS(race)} className="text-slate-400 hover:text-slate-600 p-1"><Download className="w-4 h-4" /></button>
                    <button onClick={() => { setSelectedRaceForAI(race); setAiResponse(''); setAiModalOpen(true); }} className="text-indigo-400 hover:text-indigo-600 p-1 flex items-center gap-1 text-xs font-bold">
                        <Sparkles className="w-4 h-4" /> AI
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-center text-slate-400 text-sm py-4">Tidak ada jadwal lomba lainnya.</p>
            )}
          </div>
        </div>
      </main>

      {/* --- FLOATING ADD BUTTON --- */}
      <button 
        onClick={() => setShowForm(true)}
        className="fixed bottom-6 right-6 bg-orange-600 hover:bg-orange-700 text-white p-4 rounded-full shadow-xl shadow-orange-500/30 transition-transform hover:scale-110 active:scale-95 z-40"
      >
        <Plus className="w-6 h-6" />
      </button>

      {/* --- MODAL: KONFIRMASI HAPUS (BARU) --- */}
      {deleteId && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-2xl text-center">
            <div className="bg-red-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-red-500" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">Hapus Jadwal?</h3>
            <p className="text-slate-500 text-sm mb-6">Data yang dihapus tidak dapat dikembalikan lagi.</p>
            <div className="flex gap-3">
              <button 
                onClick={() => setDeleteId(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50"
              >
                Batal
              </button>
              <button 
                onClick={executeDelete}
                className="flex-1 py-2.5 rounded-xl bg-red-500 text-white font-bold hover:bg-red-600 shadow-lg shadow-red-500/30"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL: PACE CALCULATOR --- */}
      {showPaceCalc && (
          <PaceCalculatorModal onClose={() => setShowPaceCalc(false)} />
      )}

      {/* --- MODAL: ADD RACE --- */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-slate-800">Tambah Jadwal</h3>
              <button onClick={() => setShowForm(false)}><X className="w-6 h-6 text-slate-400" /></button>
            </div>
            <form onSubmit={handleAddRace} className="space-y-4">
              <input required type="text" className="w-full p-3 bg-slate-50 border rounded-lg" placeholder="Nama Event" value={newRace.name} onChange={e => setNewRace({...newRace, name: e.target.value})} />
              <div className="grid grid-cols-2 gap-4">
                <input required type="date" className="w-full p-3 bg-slate-50 border rounded-lg" value={newRace.date} onChange={e => setNewRace({...newRace, date: e.target.value})} />
                <input type="time" className="w-full p-3 bg-slate-50 border rounded-lg" value={newRace.time} onChange={e => setNewRace({...newRace, time: e.target.value})} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <select className="w-full p-3 bg-slate-50 border rounded-lg" value={newRace.distance} onChange={e => setNewRace({...newRace, distance: e.target.value})}>
                    <option value="5">5K</option><option value="10">10K</option><option value="21.097">Half Marathon</option><option value="42.195">Full Marathon</option><option value="other">Lainnya</option>
                </select>
                <input type="text" className="w-full p-3 bg-slate-50 border rounded-lg" placeholder="Target (JJ:MM)" value={newRace.targetTime} onChange={e => setNewRace({...newRace, targetTime: e.target.value})} />
              </div>
              <input type="text" className="w-full p-3 bg-slate-50 border rounded-lg" placeholder="Lokasi" value={newRace.location} onChange={e => setNewRace({...newRace, location: e.target.value})} />
              <button type="submit" className="w-full bg-orange-600 text-white font-bold py-3 rounded-xl mt-4">Simpan</button>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL: CHECKLIST (UPDATED LOGIC) --- */}
      {activeChecklistRace && (
          <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in">
            <div className="bg-white rounded-2xl w-full max-w-md h-[80vh] flex flex-col shadow-2xl">
                <div className="p-4 border-b flex justify-between items-center bg-slate-50 rounded-t-2xl">
                    <div>
                        <h3 className="font-bold text-lg">Tas Lomba</h3>
                        <p className="text-xs text-slate-500">{activeChecklistRace.name}</p>
                    </div>
                    <button onClick={() => setShowChecklistModal(null)}><X className="w-6 h-6 text-slate-400" /></button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    {(activeChecklistRace.checklist || []).length === 0 && (
                        <div className="text-center py-10 text-slate-400">
                            <ListChecks className="w-12 h-12 mx-auto mb-2 opacity-20" />
                            <p className="text-sm">Belum ada barang di daftar.</p>
                            <button 
                                onClick={() => generateAIChecklist(activeChecklistRace)}
                                disabled={isAiLoading}
                                className="mt-4 text-xs bg-indigo-100 text-indigo-700 px-3 py-2 rounded-lg font-bold flex items-center gap-2 mx-auto"
                            >
                                {isAiLoading ? <Loader className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                                Buat Otomatis dengan AI
                            </button>
                        </div>
                    )}

                    {(activeChecklistRace.checklist || []).map((item, idx) => (
                        <div key={idx} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg cursor-pointer hover:bg-slate-100 transition" onClick={() => toggleChecklistItem(activeChecklistRace.id, item.text)}>
                            <div className={`w-5 h-5 rounded border flex items-center justify-center transition ${item.checked ? 'bg-green-500 border-green-500' : 'bg-white border-slate-300'}`}>
                                {item.checked && <CheckCircle className="w-3.5 h-3.5 text-white" />}
                            </div>
                            <span className={`transition ${item.checked ? 'line-through text-slate-400' : 'text-slate-700'}`}>{item.text}</span>
                        </div>
                    ))}
                </div>

                <div className="p-4 border-t bg-slate-50 rounded-b-2xl">
                     <form onSubmit={(e) => {
                         e.preventDefault();
                         addChecklistItem(activeChecklistRace.id, e.target.item.value);
                         e.target.item.value = '';
                     }} className="flex gap-2">
                         <input name="item" type="text" className="flex-1 px-3 py-2 rounded-lg border text-sm" placeholder="Tambah barang..." />
                         <button type="submit" className="bg-slate-800 text-white p-2 rounded-lg"><Plus className="w-5 h-5" /></button>
                     </form>
                </div>
            </div>
          </div>
      )}

      {/* --- MODAL: SHARE CARD --- */}
      {showShareModal && (
          <div className="fixed inset-0 bg-black/80 z-[80] flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in" onClick={() => setShowShareModal(null)}>
              <div className="bg-gradient-to-br from-orange-500 to-rose-600 rounded-3xl w-full max-w-sm p-6 text-white shadow-2xl transform scale-100 relative overflow-hidden" onClick={e => e.stopPropagation()}>
                  {/* Decorative */}
                  <div className="absolute top-0 right-0 -mt-10 -mr-10 w-40 h-40 bg-white/10 rounded-full blur-2xl"></div>
                  <div className="absolute bottom-0 left-0 -mb-10 -ml-10 w-40 h-40 bg-yellow-500/20 rounded-full blur-2xl"></div>

                  <div className="relative z-10 text-center space-y-4 pt-4 pb-8">
                      <div className="bg-white/20 w-16 h-16 rounded-full flex items-center justify-center mx-auto backdrop-blur-md">
                          <TrendingUp className="w-8 h-8 text-white" />
                      </div>
                      <div>
                          <p className="text-orange-100 uppercase tracking-widest text-xs font-bold mb-1">TARGET SAYA BERIKUTNYA</p>
                          <h2 className="text-3xl font-black leading-tight">{showShareModal.name}</h2>
                      </div>
                      
                      <div className="flex justify-center gap-4 py-4">
                          <div className="text-center">
                              <p className="text-2xl font-bold">{showShareModal.distance}</p>
                              <p className="text-xs text-orange-100">KM</p>
                          </div>
                          <div className="w-px bg-white/30"></div>
                           <div className="text-center">
                              <p className="text-2xl font-bold">{Math.ceil(getTimeRemaining(showShareModal.date).total / (1000 * 60 * 60 * 24))}</p>
                              <p className="text-xs text-orange-100">HARI LAGI</p>
                          </div>
                      </div>

                      <div className="bg-white/10 rounded-xl p-3 backdrop-blur-sm border border-white/10">
                          <p className="text-sm font-medium opacity-90">{showShareModal.location}</p>
                          <p className="text-xs opacity-70 mt-1">{formatDate(showShareModal.date)}</p>
                      </div>

                      <p className="text-xs opacity-50 italic mt-4">#LariKuApp #RaceDayReady</p>
                  </div>

                  <button className="w-full bg-white text-orange-600 font-bold py-3 rounded-xl shadow-lg mt-2 flex items-center justify-center gap-2" onClick={() => { showToast('Screenshot layar ini untuk berbagi!'); }}>
                      <Camera className="w-4 h-4" /> Screenshot untuk Berbagi
                  </button>
              </div>
          </div>
      )}

      {/* --- MODAL: AI COACH --- */}
      {aiModalOpen && selectedRaceForAI && (
        <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-5 text-white shrink-0">
              <div className="flex justify-between items-start">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Sparkles className="w-4 h-4 text-yellow-300 animate-pulse" />
                    <span className="text-xs font-bold bg-white/20 px-2 py-0.5 rounded uppercase tracking-wider">Coach AI</span>
                  </div>
                  <h3 className="text-xl font-bold">{selectedRaceForAI.name}</h3>
                </div>
                <button onClick={() => setAiModalOpen(false)}><X className="w-6 h-6 text-white/70 hover:text-white" /></button>
              </div>
            </div>

            {/* AI Controls */}
            <div className="p-3 border-b border-slate-100 bg-slate-50 flex gap-2 shrink-0 overflow-x-auto no-scrollbar">
               {[
                   {id: 'plan', label: 'Latihan', icon: <Calendar className="w-3 h-3"/>},
                   {id: 'strategy', label: 'Strategi', icon: <BrainCircuit className="w-3 h-3"/>},
                   {id: 'nutrition', label: 'Nutrisi', icon: <Utensils className="w-3 h-3"/>},
                   {id: 'weather', label: 'Cuaca/Outfit', icon: <CloudSun className="w-3 h-3"/>},
                   {id: 'motivation', label: 'Motivasi', icon: <Dumbbell className="w-3 h-3"/>},
               ].map(tab => (
                 <button 
                    key={tab.id}
                    onClick={() => callGeminiAPI(tab.id)}
                    disabled={isAiLoading}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${aiActiveTab === tab.id ? 'bg-indigo-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200'}`}
                  >
                    {tab.icon} {tab.label}
                  </button>
               ))}
            </div>

            {/* AI Output */}
            <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50 min-h-[300px]">
              {isAiLoading ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-4">
                  <Loader className="w-8 h-8 animate-spin text-indigo-500" />
                  <p className="animate-pulse text-xs font-bold">Coach sedang berpikir...</p>
                </div>
              ) : aiError ? (
                <div className="text-red-500 text-center p-4 text-sm">{aiError}</div>
              ) : aiResponse ? (
                <div className="prose prose-sm prose-slate max-w-none">
                  <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-100 whitespace-pre-wrap leading-relaxed text-slate-700 text-sm">
                    {aiResponse}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 text-center p-8">
                  <MessageSquare className="w-10 h-10 text-indigo-200 mb-3" />
                  <p className="text-sm">Pilih topik di atas untuk memulai konsultasi.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// --- SUB-COMPONENTS ---

const CountdownUnit = ({ value, label }) => (
  <div className="text-center">
    <div className="bg-slate-100 text-slate-800 w-12 h-12 md:w-14 md:h-14 rounded-xl flex items-center justify-center text-lg md:text-xl font-bold shadow-inner border border-slate-200 mb-1">
      {value < 0 ? 0 : value}
    </div>
    <span className="text-[10px] font-bold text-slate-400">{label}</span>
  </div>
);

const ActionButton = ({ icon, label, onClick, color }) => (
    <button onClick={onClick} className={`flex flex-col items-center gap-1 p-2 rounded-lg hover:brightness-95 transition ${color} bg-opacity-50`}>
        <div className={`p-2 rounded-full bg-white/50`}>{icon}</div>
        <span className="text-[10px] font-bold">{label}</span>
    </button>
);

const PaceCalculatorModal = ({ onClose }) => {
    const [dist, setDist] = useState('');
    const [time, setTime] = useState('');
    const [result, setResult] = useState(null);

    const calculate = () => {
        if(!dist || !time) return;
        const [h, m, s] = time.split(':').map(Number);
        const totalMin = (h || 0) * 60 + (m || 0) + (s || 0) / 60;
        const paceDec = totalMin / parseFloat(dist);
        const paceMin = Math.floor(paceDec);
        const paceSec = Math.round((paceDec - paceMin) * 60);
        setResult(`${paceMin}:${paceSec < 10 ? '0' : ''}${paceSec} /km`);
    }

    return (
        <div className="fixed inset-0 bg-black/50 z-[90] flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in">
            <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-2xl">
                <div className="flex justify-between mb-4">
                    <h3 className="font-bold text-lg flex items-center gap-2"><Calculator className="w-5 h-5"/> Kalkulator Pace</h3>
                    <button onClick={onClose}><X className="w-5 h-5 text-slate-400"/></button>
                </div>
                <div className="space-y-3">
                    <div>
                        <label className="text-xs font-bold text-slate-500">Jarak (KM)</label>
                        <input type="number" className="w-full p-2 border rounded-lg" value={dist} onChange={e => setDist(e.target.value)} placeholder="Contoh: 10" />
                    </div>
                    <div>
                        <label className="text-xs font-bold text-slate-500">Target Waktu (JJ:MM:DD)</label>
                        <input type="text" className="w-full p-2 border rounded-lg" value={time} onChange={e => setTime(e.target.value)} placeholder="01:00:00" />
                    </div>
                    <button onClick={calculate} className="w-full bg-indigo-600 text-white font-bold py-2 rounded-lg">Hitung</button>
                    
                    {result && (
                        <div className="mt-4 bg-indigo-50 p-4 rounded-xl text-center">
                            <p className="text-xs text-indigo-500 font-bold uppercase">Rata-rata Pace Anda</p>
                            <p className="text-3xl font-black text-indigo-700">{result}</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

export default RaceReminderApp;
