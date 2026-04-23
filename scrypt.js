// ========== КОНФИГУРАЦИЯ SUPABASE ==========
const SUPABASE_URL = 'https://vwujudwlkkukncswecch.supabase.co';
const SUPABASE_KEY = 'sb_publishable_sqNOI2uz1xkJDy4scry0nQ_b4ih5GQe';

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// ========== СОСТОЯНИЕ ==========
let currentUser = null;
let currentProfile = null;
let currentChat = null;
let users = [];
let messages = [];

// ========== DOM ЭЛЕМЕНТЫ ==========
const screens = {
    login: document.getElementById('loginScreen'),
    main: document.getElementById('mainScreen'),
    chat: document.getElementById('chatScreen'),
    profile: document.getElementById('profileScreen')
};

// ========== ИНИЦИАЛИЗАЦИЯ ==========
document.addEventListener('DOMContentLoaded', () => {
    initBackground();
    initAuth();
    initNavigation();
    initChat();
    initProfile();
    initSearch();
    checkSession();
    subscribeToMessages();
});

// ========== ФОН ==========
function initBackground() {
    const canvas = document.getElementById('backgroundCanvas');
    const ctx = canvas.getContext('2d');
    let clouds = [], feathers = [];
    
    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);
    resize();
    
    for (let i = 0; i < 5; i++) {
        clouds.push({ x: Math.random() * canvas.width, y: 50 + Math.random() * 150, speed: 0.2 + Math.random() * 0.3, size: 0.7 + Math.random() * 0.8 });
    }
    for (let i = 0; i < 15; i++) {
        feathers.push({ x: Math.random() * canvas.width, y: Math.random() * canvas.height, speedY: 1 + Math.random() * 2, speedX: 0.2 + Math.random() * 0.5, rotation: Math.random() * 360, rotationSpeed: 0.5 + Math.random() });
    }
    
    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, '#87CEEB');
        gradient.addColorStop(1, '#E0F0FF');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        clouds.forEach(c => {
            c.x += c.speed;
            if (c.x > canvas.width + 200) c.x = -200;
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.beginPath();
            ctx.arc(c.x, c.y, 40 * c.size, 0, Math.PI*2);
            ctx.arc(c.x + 45*c.size, c.y - 10*c.size, 50*c.size, 0, Math.PI*2);
            ctx.fill();
        });
        
        requestAnimationFrame(animate);
    }
    animate();
}

// ========== АВТОРИЗАЦИЯ ==========
function initAuth() {
    const tabs = document.querySelectorAll('#authTabs .tab-btn');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const target = tab.dataset.tab;
            loginForm.classList.toggle('active', target === 'login');
            registerForm.classList.toggle('active', target === 'register');
        });
    });
    
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) return showError(error.message);
        currentUser = data.user;
        await loadProfile();
        showScreen('main');
    });
    
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('registerName').value.trim();
        const email = document.getElementById('registerEmail').value.trim();
        const password = document.getElementById('registerPassword').value;
        if (!name || !email || !password) return showError('Заполни все поля');
        if (password.length < 6) return showError('Пароль минимум 6 символов');
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) return showError(error.message);
        if (data.user) {
            await supabase.from('profiles').insert({ id: data.user.id, name, email, avatar: '🕊️', last_seen: Date.now() });
            await supabase.auth.signInWithPassword({ email, password });
            currentUser = data.user;
            await loadProfile();
            showScreen('main');
        }
    });
}

function showError(msg) {
    const el = document.getElementById('authError');
    el.textContent = msg;
    setTimeout(() => el.textContent = '', 4000);
}

async function loadProfile() {
    if (!currentUser) return;
    const { data } = await supabase.from('profiles').select('*').eq('id', currentUser.id).single();
    currentProfile = data;
    await supabase.from('profiles').update({ last_seen: Date.now() }).eq('id', currentUser.id);
}

async function checkSession() {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
        currentUser = data.session.user;
        await loadProfile();
        showScreen('main');
    }
}

// ========== НАВИГАЦИЯ ==========
function initNavigation() {
    document.getElementById('logoutBtn').addEventListener('click', logout);
    document.getElementById('logoutHeaderBtn').addEventListener('click', logout);
    document.getElementById('logoutProfileBtn').addEventListener('click', logout);
    
    document.getElementById('backFromProfileBtn').addEventListener('click', () => showScreen('main'));
    document.getElementById('backFromChatBtn').addEventListener('click', () => { showScreen('main'); currentChat = null; });
    
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const nav = btn.dataset.nav;
            document.getElementById('chatsList').classList.toggle('active', nav === 'chats');
            document.getElementById('contactsList').classList.toggle('active', nav === 'contacts');
            if (nav === 'profile') showScreen('profile');
            else if (nav === 'chats') loadChatsList();
            else if (nav === 'contacts') loadContactsList();
        });
    });
}

function showScreen(screenName) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    screens[screenName].classList.add('active');
    if (screenName === 'main') { loadContactsList(); loadChatsList(); }
    if (screenName === 'profile') loadProfileData();
}

async function logout() {
    await supabase.auth.signOut();
    currentUser = null;
    currentProfile = null;
    showScreen('login');
}

// ========== ПОИСК ==========
function initSearch() {
    document.getElementById('searchInput').addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        document.querySelectorAll('.chat-item, .contact-item').forEach(item => {
            const name = item.querySelector('.chat-name, .contact-name')?.textContent.toLowerCase() || '';
            item.style.display = name.includes(query) ? 'flex' : 'none';
        });
    });
}

// ========== КОНТАКТЫ И ЧАТЫ ==========
async function loadContactsList() {
    const { data } = await supabase.from('profiles').select('*').neq('id', currentUser?.id);
    users = data || [];
    document.getElementById('contactsList').innerHTML = users.map(u => `
        <div class="contact-item" onclick="startChat('${u.id}')">
            <div class="contact-avatar">${u.avatar||'🕊️'}</div>
            <div class="contact-info">
                <div class="contact-name">${u.name}</div>
                <div class="chat-status">${getOnlineStatus(u.last_seen)}</div>
            </div>
        </div>
    `).join('');
}

async function loadChatsList() {
    const { data: msgs } = await supabase.from('messages').select('*').or(`from_user_id.eq.${currentUser?.id},to_user_id.eq.${currentUser?.id}`).order('created_at', { ascending: false });
    const { data: profiles } = await supabase.from('profiles').select('*').neq('id', currentUser?.id);
    const map = new Map();
    msgs?.forEach(m => {
        const other = m.from_user_id === currentUser.id ? m.to_user_id : m.from_user_id;
        if (!map.has(other)) {
            const u = profiles?.find(p => p.id === other);
            if (u) map.set(other, { user: u, lastMessage: m, unread: m.to_user_id === currentUser.id && !m.is_read ? 1 : 0 });
        }
    });
    const chats = Array.from(map.values());
    document.getElementById('chatsList').innerHTML = chats.map(c => `
        <div class="chat-item" onclick="startChat('${c.user.id}')">
            <div class="chat-avatar">${c.user.avatar||'🕊️'}</div>
            <div class="chat-info">
                <div class="chat-name">${c.user.name} <span class="chat-status">${getOnlineStatus(c.user.last_seen)}</span></div>
                <div class="chat-last-message">${c.lastMessage?.text || '📝'}</div>
            </div>
            <div class="chat-meta">
                <span class="chat-time">${formatTime(c.lastMessage?.created_at)}</span>
                ${c.unread ? `<span class="unread-badge">${c.unread}</span>` : ''}
            </div>
        </div>
    `).join('');
}

function getOnlineStatus(ls) {
    if (!ls) return '⚫';
    const d = Date.now() - ls;
    if (d < 60000) return '🟢';
    if (d < 300000) return '🟡';
    return '⚫';
}
function formatTime(ts) { return ts ? new Date(ts).toLocaleTimeString('ru-RU', { hour:'2-digit', minute:'2-digit' }) : ''; }

function startChat(userId) {
    const u = users.find(u => u.id === userId);
    if (!u) return;
    currentChat = u;
    document.getElementById('chatAvatar').textContent = u.avatar||'🕊️';
    document.getElementById('chatName').textContent = u.name;
    document.getElementById('chatStatus').textContent = getOnlineStatus(u.last_seen);
    showScreen('chat');
    loadMessages();
}

// ========== ЧАТ ==========
function initChat() {
    document.getElementById('sendMessageBtn').addEventListener('click', sendMessage);
    document.getElementById('chatInput').addEventListener('keypress', e => { if (e.key === 'Enter') sendMessage(); });
    document.getElementById('attachBtn').addEventListener('click', () => document.getElementById('fileInput').click());
    document.getElementById('fileInput').addEventListener('change', async e => {
        const f = e.target.files[0]; if (!f) return;
        const r = new FileReader(); r.onload = ev => sendPhotoMessage(ev.target.result); r.readAsDataURL(f);
    });
    document.getElementById('clearChatBtn').addEventListener('click', async () => {
        if (!currentChat || !confirm('Удалить переписку?')) return;
        const ids = messages.filter(m => m.from_user_id === currentUser.id || m.to_user_id === currentUser.id).map(m => m.id);
        if (ids.length) await supabase.from('messages').delete().in('id', ids);
        messages = [];
        renderMessages();
        loadChatsList();
    });
}

async function loadMessages() {
    if (!currentChat) return;
    const { data } = await supabase.from('messages').select('*')
        .or(`from_user_id.eq.${currentUser.id},to_user_id.eq.${currentUser.id}`)
        .order('created_at', { ascending: true });
    messages = (data||[]).filter(m => (m.from_user_id===currentUser.id && m.to_user_id===currentChat.id) || (m.from_user_id===currentChat.id && m.to_user_id===currentUser.id));
    renderMessages();
    const und = messages.filter(m => m.to_user_id===currentUser.id && !m.is_delivered);
    if (und.length) await supabase.from('messages').update({ is_delivered: true }).in('id', und.map(m=>m.id));
}

function renderMessages() {
    const c = document.getElementById('messagesList');
    c.innerHTML = messages.map(m => {
        const out = m.from_user_id === currentUser.id;
        let content = m.photo_base64 ? `<img src="${m.photo_base64}" class="message-photo" onclick="window.open(this.src)">` : (m.text||'');
        return `<div class="message ${out?'out':'in'}"><div class="message-content">${content}</div><div class="message-time">${formatTime(m.created_at)} ${out?`<span class="message-check ${m.is_delivered?'delivered':''}">✓✓</span>`:''}</div></div>`;
    }).join('');
    c.scrollTop = c.scrollHeight;
}

async function sendMessage() {
    const inp = document.getElementById('chatInput');
    const txt = inp.value.trim();
    if (!txt || !currentChat) return;
    inp.value = '';
    await supabase.from('messages').insert({ from_user_id: currentUser.id, from_name: currentProfile?.name||'Голубь', to_user_id: currentChat.id, text: txt, timestamp: Date.now() });
}
async function sendPhotoMessage(b64) {
    if (!currentChat) return;
    await supabase.from('messages').insert({ from_user_id: currentUser.id, from_name: currentProfile?.name||'Голубь', to_user_id: currentChat.id, photo_base64: b64, timestamp: Date.now() });
}

// ========== REALTIME ==========
function subscribeToMessages() {
    supabase.channel('msgs').on('postgres_changes', { event:'INSERT', schema:'public', table:'messages' }, p => {
        const m = p.new;
        if (currentChat && ((m.from_user_id===currentUser?.id && m.to_user_id===currentChat.id)||(m.from_user_id===currentChat.id && m.to_user_id===currentUser?.id))) { messages.push(m); renderMessages(); }
        if (screens.main.classList.contains('active')) loadChatsList();
        if (m.to_user_id===currentUser?.id && currentChat?.id !== m.from_user_id) new Audio('data:audio/wav;base64,UklGRlwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVoAAACAgICAf39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f38=').play();
    }).subscribe();
}

// ========== ПРОФИЛЬ ==========
function initProfile() {
    document.getElementById('saveProfileBtn').addEventListener('click', saveProfile);
    document.querySelectorAll('.emoji-option').forEach(el => el.addEventListener('click', async e => {
        const av = e.target.textContent;
        document.getElementById('profileAvatar').textContent = av;
        currentProfile.avatar = av;
        await supabase.from('profiles').update({ avatar: av }).eq('id', currentUser.id);
    }));
}
function loadProfileData() {
    if (!currentProfile) return;
    document.getElementById('profileAvatar').textContent = currentProfile.avatar||'🕊️';
    document.getElementById('profileName').value = currentProfile.name||'';
    document.getElementById('profileEmail').value = currentProfile.email||'';
}
async function saveProfile() {
    const name = document.getElementById('profileName').value;
    await supabase.from('profiles').update({ name }).eq('id', currentUser.id);
    currentProfile.name = name;
    showScreen('main');
}

// ========== SERVICE WORKER ==========
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/service-worker.js').then(reg => console.log('✅ SW')).catch(err => console.log('❌ SW', err));
    });
}

window.startChat = startChat;