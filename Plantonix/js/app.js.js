// ============================================
// js/app.js - LÓGICA PRINCIPAL DO PLANTONIX
// ============================================

// ===== ESTADO GLOBAL =====
// Guarda todas as informações do app enquanto ele está rodando
const state = {
    currentUser: null,      // Usuário logado
    userData: null,         // Dados do usuário (nome, email, perfil)
    companyId: null,        // ID da empresa
    companyData: null,      // Dados da empresa
    isAdmin: false,         // É administrador?
    isLoaded: false,        // Já carregou os dados?
    profile: null,          // 'administrador' ou 'colaborador'
    
    // Dados da empresa
    employees: [],          // Lista de colaboradores
    scaleData: {},          // Dados da escala (dia -> colaborador)
    patientData: { nome: '', quarto: '', obs: '' },
    avisos: [],
    history: [],
    
    // Controles do calendário
    currentYear: new Date().getFullYear(),
    currentMonth: new Date().getMonth(),
    
    // Tema (claro/escuro)
    theme: localStorage.getItem('plantonix_theme') || 'light',
    
    // Busca
    searchTerm: '',
    
    // Cor selecionada para novo colaborador
    selectedColor: 0,
    
    // Data que está sendo editada
    editingDate: null,
    
    // Listeners (para sincronização em tempo real)
    scaleListener: null,
    employeesListener: null
};

// ===== CONSTANTES =====
// 50 cores para os colaboradores
const COLORS = [
    '#FF6B6B', '#FF8E53', '#FECA57', '#48DBFB', '#FF9FF3',
    '#54A0FF', '#5F27CD', '#1DD1A1', '#F368E0', '#00D2D3',
    '#FF6B81', '#FFA502', '#2ED573', '#1E90FF', '#A29BFE',
    '#FD79A8', '#00B894', '#E17055', '#6C5CE7', '#00CEC9',
    '#FF7675', '#FDCB6E', '#55EFC4', '#81ECEC', '#FAB1A0',
    '#74B9FF', '#A29BFE', '#FD79A8', '#00B894', '#E17055',
    '#6C5CE7', '#00CEC9', '#FF7675', '#FDCB6E', '#55EFC4',
    '#81ECEC', '#FAB1A0', '#74B9FF', '#A29BFE', '#FD79A8',
    '#00B894', '#E17055', '#6C5CE7', '#00CEC9', '#FF7675',
    '#FDCB6E', '#55EFC4', '#81ECEC', '#FAB1A0', '#74B9FF'
];

// Nomes dos meses
const MONTHS = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

// Nomes dos dias da semana
const WEEKDAYS = ['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];

// ===== FUNÇÕES AUXILIARES =====

// Formata uma data no padrão YYYY-MM-DD
function formatDate(year, month, day) {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// Retorna o nome do mês
function getMonthName(month) {
    return MONTHS[month] || 'Mês';
}

// Retorna quantos dias tem o mês
function getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
}

// Retorna o dia da semana do primeiro dia do mês (0 = domingo)
function getFirstDayOfMonth(year, month) {
    return new Date(year, month, 1).getDay();
}

// Retorna a cor de um colaborador pelo nome
function getEmployeeColor(nome) {
    const emp = state.employees.find(e => e.nome === nome);
    return emp ? emp.cor : -1;
}

// ============================================
// TOAST (MENSAGENS FLUTUANTES)
// ============================================
function showToast(message, type = 'info') {
    const container = document.querySelector('.toast-container') || (() => {
        const c = document.createElement('div');
        c.className = 'toast-container';
        document.body.appendChild(c);
        return c;
    })();
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    
    container.innerHTML = '';
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(20px)';
        setTimeout(() => {
            if (container.children.length === 0) container.remove();
        }, 300);
    }, 3000);
}

// ============================================
// TELAS (MOSTRAR/ESCONDER)
// ============================================

// Mostra a tela de login
function showLoginScreen() {
    document.getElementById('loginScreen').classList.add('active');
    document.getElementById('forgotPasswordScreen').style.display = 'none';
    document.getElementById('app').classList.remove('active');
}

// Mostra o aplicativo principal
function showApp() {
    document.getElementById('loginScreen').classList.remove('active');
    document.getElementById('forgotPasswordScreen').style.display = 'none';
    document.getElementById('app').classList.add('active');
}

// Mostra a tela de recuperar senha
function showForgotPassword() {
    document.getElementById('loginScreen').classList.remove('active');
    document.getElementById('forgotPasswordScreen').style.display = 'flex';
}

// Volta para a tela de login
function goBackToLogin() {
    document.getElementById('forgotPasswordScreen').style.display = 'none';
    showLoginScreen();
}

// ============================================
// TABS (LOGIN / CADASTRO)
// ============================================
function switchTab(tab) {
    state.isSignup = tab === 'signup';
    
    document.getElementById('tabLogin').classList.toggle('active', tab === 'login');
    document.getElementById('tabSignup').classList.toggle('active', tab === 'signup');
    
    document.getElementById('loginForm').style.display = tab === 'login' ? 'block' : 'none';
    document.getElementById('signupForm').style.display = tab === 'signup' ? 'block' : 'none';
    
    document.getElementById('footerText').innerHTML = tab === 'login' 
        ? 'Não tem conta? <a onclick="switchTab(\'signup\')">Crie uma agora</a>'
        : 'Já tem conta? <a onclick="switchTab(\'login\')">Faça login</a>';
    
    updateProfileFields();
}

// ============================================
// PERFIL - TELA DE LOGIN
// ============================================
function selectProfileLogin(profile) {
    state.profile = profile;
    
    document.getElementById('profileAdmin').className = 'profile-option' + (profile === 'admin' ? ' selected-admin' : '');
    document.getElementById('profileColab').className = 'profile-option' + (profile === 'colab' ? ' selected-colab' : '');
    
    updateProfileFields();
}

function updateProfileFields() {
    const isAdmin = state.profile === 'admin';
    document.getElementById('adminFields').className = 'company-fields' + (isAdmin && state.isSignup ? ' show' : '');
    document.getElementById('colabFields').className = 'invite-fields' + (!isAdmin && state.isSignup ? ' show' : '');
}

// ============================================
// MOSTRAR/ESCONDER SENHA
// ============================================
function togglePassword(inputId, button) {
    const input = document.getElementById(inputId);
    if (input.type === 'password') {
        input.type = 'text';
        button.textContent = '🙈';
    } else {
        input.type = 'password';
        button.textContent = '👁️';
    }
}

// ============================================
// RECUPERAR SENHA
// ============================================
async function resetPassword() {
    const email = document.getElementById('resetEmail').value.trim();
    const errorEl = document.getElementById('resetError');
    const successEl = document.getElementById('resetSuccess');
    const btn = document.querySelector('#forgotPasswordScreen .btn-login');
    
    errorEl.style.display = 'none';
    successEl.style.display = 'none';
    
    if (!email) {
        errorEl.textContent = '❌ Digite seu e-mail.';
        errorEl.style.display = 'block';
        return;
    }
    
    btn.disabled = true;
    btn.textContent = '⏳ Enviando...';
    
    try {
        await resetPassword(email);
        successEl.textContent = '✅ Link de recuperação enviado para seu e-mail!';
        successEl.style.display = 'block';
        setTimeout(() => goBackToLogin(), 3000);
    } catch (error) {
        let message = '❌ Erro ao enviar link. Tente novamente.';
        if (error.code === 'auth/user-not-found') {
            message = '❌ Nenhum usuário encontrado com este e-mail.';
        }
        errorEl.textContent = message;
        errorEl.style.display = 'block';
    }
    
    btn.disabled = false;
    btn.textContent = '📧 Enviar Link';
}

// ============================================
// LOGIN
// ============================================
async function handleLogin() {
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const selectedProfile = state.profile;
    const errorEl = document.getElementById('loginError');
    const btn = document.getElementById('loginBtn');
    
    errorEl.style.display = 'none';
    
    if (!email || !password) {
        errorEl.textContent = '❌ Preencha todos os campos.';
        errorEl.style.display = 'block';
        return;
    }
    
    if (!selectedProfile) {
        errorEl.textContent = '❌ Selecione um perfil (Administrador ou Colaborador).';
        errorEl.style.display = 'block';
        return;
    }
    
    btn.disabled = true;
    btn.textContent = '⏳ Entrando...';
    
    try {
        const result = await loginUser(email, password);
        
        // Validar se o perfil selecionado bate com o cadastrado
        if (result.profile !== selectedProfile) {
            await logoutUser();
            const perfilCorreto = result.profile === 'administrador' ? 'Administrador' : 'Colaborador';
            throw new Error(`❌ Este usuário é um ${perfilCorreto}. Selecione o perfil ${perfilCorreto}.`);
        }
        
        // Atualizar estado
        state.currentUser = result.user;
        state.userData = result.userData;
        state.companyId = result.companyId;
        state.isAdmin = result.profile === 'administrador';
        state.profile = result.profile;
        
        // Carregar dados
        await loadAndRenderData();
        
        showApp();
        renderApp();
        
        const mensagem = state.isAdmin 
            ? `👑 Bem-vindo, ${result.userData.nome || 'Administrador'}! Controle total ativado.`
            : `👤 Bem-vindo, ${result.userData.nome || 'Colaborador'}! Apenas visualização.`;
        
        showToast(mensagem, 'success');
        
    } catch (error) {
        console.error('❌ Erro no login:', error);
        let message = '❌ E-mail ou senha incorretos.';
        if (error.code === 'auth/user-not-found') {
            message = '❌ Usuário não encontrado. Crie uma conta primeiro.';
        } else if (error.code === 'auth/wrong-password') {
            message = '❌ Senha incorreta.';
        } else if (error.code === 'auth/too-many-requests') {
            message = '❌ Muitas tentativas. Aguarde alguns minutos.';
        } else if (error.message) {
            message = error.message;
        }
        errorEl.textContent = message;
        errorEl.style.display = 'block';
        await logoutUser();
    }
    
    btn.disabled = false;
    btn.textContent = '🔐 Entrar';
}

// ============================================
// LOGIN COM GOOGLE
// ============================================
async function handleGoogleLogin() {
    const errorEl = document.getElementById('loginError');
    const btn = document.getElementById('googleLoginBtn');
    
    errorEl.style.display = 'none';
    
    btn.disabled = true;
    btn.textContent = '⏳ Entrando com Google...';
    
    try {
        const result = await loginWithGoogle();
        
        // Validar perfil
        if (!result.profile) {
            throw new Error('❌ Perfil não definido. Contate o administrador.');
        }
        
        // Atualizar estado
        state.currentUser = result.user;
        state.userData = result.userData;
        state.companyId = result.companyId;
        state.isAdmin = result.profile === 'administrador';
        state.profile = result.profile;
        
        // Carregar dados
        await loadAndRenderData();
        
        showApp();
        renderApp();
        
        const mensagem = state.isAdmin 
            ? `👑 Bem-vindo, ${result.userData.nome || 'Administrador'}!`
            : `👤 Bem-vindo, ${result.userData.nome || 'Colaborador'}!`;
        
        showToast(mensagem, 'success');
        
    } catch (error) {
        console.error('❌ Erro no login com Google:', error);
        errorEl.textContent = error.message || '❌ Erro ao fazer login com Google.';
        errorEl.style.display = 'block';
        
        // Se o usuário não existe, sugerir criar conta
        if (error.message.includes('Usuário não encontrado')) {
            showToast('📝 Você precisa criar uma conta primeiro. Use "Criar Conta" com seu e-mail Google.', 'info');
        }
    }
    
    btn.disabled = false;
    btn.textContent = 'Entrar com Google';
}

// ============================================
// CADASTRO
// ============================================
async function handleSignup() {
    const nome = document.getElementById('signupName').value.trim();
    const email = document.getElementById('signupEmail').value.trim();
    const password = document.getElementById('signupPassword').value;
    const confirmPassword = document.getElementById('signupConfirmPassword').value;
    const selectedProfile = state.profile;
    const errorEl = document.getElementById('signupError');
    const successEl = document.getElementById('signupSuccess');
    const btn = document.getElementById('signupBtn');
    
    errorEl.style.display = 'none';
    successEl.style.display = 'none';
    
    // Validações
    if (!nome || !email || !password || !confirmPassword) {
        errorEl.textContent = '❌ Preencha todos os campos.';
        errorEl.style.display = 'block';
        return;
    }
    
    if (!selectedProfile) {
        errorEl.textContent = '❌ Selecione um perfil (Administrador ou Colaborador).';
        errorEl.style.display = 'block';
        return;
    }
    
    if (password.length < 6) {
        errorEl.textContent = '❌ A senha deve ter pelo menos 6 caracteres.';
        errorEl.style.display = 'block';
        return;
    }
    
    if (password !== confirmPassword) {
        errorEl.textContent = '❌ As senhas não coincidem.';
        errorEl.style.display = 'block';
        return;
    }
    
    btn.disabled = true;
    btn.textContent = '⏳ Criando conta...';
    
    try {
        let result;
        
        if (selectedProfile === 'admin') {
            // ADMINISTRADOR
            const companyName = document.getElementById('signupCompanyName').value.trim();
            const companySubname = document.getElementById('signupCompanySubname').value.trim();
            
            if (!companyName) {
                throw new Error('❌ Digite o nome da empresa.');
            }
            
            result = await signupAdmin(email, password, nome, companyName, companySubname);
            
        } else {
            // COLABORADOR
            const companyCode = document.getElementById('signupCompanyCode').value.trim();
            
            if (!companyCode) {
                throw new Error('❌ Digite o código da empresa.');
            }
            
            result = await signupColaborator(email, password, nome, companyCode);
        }
        
        // Atualizar estado
        state.currentUser = result.user;
        state.companyId = result.companyId;
        state.isAdmin = result.isAdmin;
        state.profile = result.isAdmin ? 'administrador' : 'colaborador';
        state.userData = { nome, email, perfil: state.profile };
        
        // Carregar dados
        await loadAndRenderData();
        
        successEl.textContent = '✅ Conta criada com sucesso!';
        successEl.style.display = 'block';
        
        showApp();
        renderApp();
        
        const mensagem = result.isAdmin 
            ? '🎉 Bem-vindo como Administrador! Você tem controle total do sistema.'
            : '🎉 Bem-vindo como Colaborador! Você pode visualizar a escala.';
        
        showToast(mensagem, 'success');
        
    } catch (error) {
        console.error('❌ Erro no cadastro:', error);
        
        let errorMessage = error.message || 'Erro ao criar conta. Tente novamente.';
        
        if (error.code === 'auth/email-already-in-use') {
            errorMessage = '❌ Este e-mail já está em uso. Faça login ou use outro e-mail.';
        } else if (error.code === 'auth/invalid-email') {
            errorMessage = '❌ E-mail inválido.';
        } else if (error.code === 'auth/weak-password') {
            errorMessage = '❌ Senha muito fraca. Use pelo menos 6 caracteres.';
        }
        
        errorEl.textContent = errorMessage;
        errorEl.style.display = 'block';
        
        if (auth.currentUser) {
            try {
                await auth.currentUser.delete();
            } catch (e) {
                console.warn('⚠️ Não foi possível remover o usuário:', e);
            }
        }
    }
    
    btn.disabled = false;
    btn.textContent = '📝 Criar Conta';
}

// ============================================
// LOGOUT
// ============================================
async function handleLogout() {
    try {
        // Remover listeners
        if (state.scaleListener) {
            state.scaleListener();
            state.scaleListener = null;
        }
        if (state.employeesListener) {
            state.employeesListener();
            state.employeesListener = null;
        }
        
        await logoutUser();
        
        // Resetar estado
        state.currentUser = null;
        state.companyId = null;
        state.isLoaded = false;
        state.isAdmin = false;
        state.profile = null;
        state.userData = null;
        state.employees = [];
        state.scaleData = {};
        
        showLoginScreen();
        switchTab('login');
        showToast('👋 Até logo!', 'info');
        
    } catch (error) {
        console.error('Erro ao fazer logout:', error);
        showToast('❌ Erro ao sair.', 'error');
    }
}

// ============================================
// CARREGAR DADOS
// ============================================
async function loadAndRenderData() {
    if (!state.companyId) return;
    
    try {
        const data = await loadCompanyData(state.companyId);
        
        if (data) {
            state.companyData = data.companyData;
            state.employees = data.employees || [];
            state.scaleData = data.scaleData || {};
            state.patientData = data.configData || { nome: '', quarto: '', obs: '' };
            state.avisos = data.avisos || [];
            state.history = data.history || [];
            
            state.isLoaded = true;
        }
        
        // Configurar listeners em tempo real
        setupListeners();
        
    } catch (error) {
        console.error('❌ Erro ao carregar dados:', error);
        showToast('⚠️ Erro ao carregar dados da nuvem.', 'error');
        state.isLoaded = true;
    }
}

// ============================================
// LISTENERS EM TEMPO REAL
// ============================================
function setupListeners() {
    // Remover listeners antigos
    if (state.scaleListener) {
        state.scaleListener();
        state.scaleListener = null;
    }
    if (state.employeesListener) {
        state.employeesListener();
        state.employeesListener = null;
    }
    
    // Listener de escala (atualiza quando o admin muda)
    state.scaleListener = listenScale(state.companyId, (newScaleData) => {
        state.scaleData = newScaleData;
        if (state.isLoaded) {
            renderCalendar();
            updateGreeting();
            updateShiftCount();
        }
    });
    
    // Listener de colaboradores (atualiza quando o admin muda)
    state.employeesListener = listenEmployees(state.companyId, (newEmployees) => {
        state.employees = newEmployees;
        if (state.isLoaded) {
            renderEmployeeList();
            renderCalendar();
            updateGreeting();
        }
    });
}

// ============================================
// SALVAR NA NUVEM
// ============================================
async function saveToCloud() {
    if (!state.companyId || !state.isAdmin) {
        if (!state.isAdmin) {
            showToast('🔒 Apenas Administradores podem salvar alterações.', 'error');
        }
        return;
    }
    
    try {
        await saveScaleData(state.companyId, state.scaleData);
        
        // Salvar colaboradores
        const employeesRef = db.collection('empresas')
            .doc(state.companyId)
            .collection('colaboradores');
        
        const snapshot = await employeesRef.get();
        for (const doc of snapshot.docs) {
            await doc.ref.delete();
        }
        for (const emp of state.employees) {
            await employeesRef.add(emp);
        }
        
        // Salvar paciente
        await saveConfig(state.companyId, 'paciente', state.patientData);
        
        console.log('✅ Dados salvos na nuvem!');
        
    } catch (error) {
        console.error('❌ Erro ao salvar na nuvem:', error);
        showToast('⚠️ Erro ao salvar dados na nuvem.', 'error');
    }
}

// ============================================
// ADICIONAR HISTÓRICO
// ============================================
async function addHistory(action) {
    if (!state.companyId || !state.isAdmin) return;
    
    try {
        await addHistory(
            state.companyId,
            action,
            state.currentUser ? state.currentUser.email : 'Sistema'
        );
        
        state.history.unshift({
            action: action,
            data: new Date().toLocaleString()
        });
        
        if (state.history.length > 100) {
            state.history = state.history.slice(0, 100);
        }
        
    } catch (error) {
        console.error('❌ Erro ao salvar histórico:', error);
    }
}

// ============================================
// RENDER APP (MOSTRAR A INTERFACE)
// ============================================
function renderApp() {
    const isAdmin = state.isAdmin;
    const companyName = state.companyData ? state.companyData.nome : '';
    const subname = state.companyData ? state.companyData.subnome : '';
    
    // Brand - nome da empresa
    document.getElementById('brandSubname').innerHTML = companyName || '<span class="placeholder">Clique para definir o nome da empresa</span> <span class="edit-icon">✏️</span>';
    document.getElementById('headerSubname').textContent = companyName || 'Sua Escala';
    
    // Panel Badge - mostra o perfil
    const panelBadge = document.getElementById('panelBadge');
    if (isAdmin) {
        panelBadge.className = 'panel-badge admin';
        panelBadge.innerHTML = '<span class="panel-icon">👑</span> Painel do Administrador';
    } else {
        panelBadge.className = 'panel-badge colab';
        panelBadge.innerHTML = '<span class="panel-icon">👤</span> Área do Colaborador';
    }
    
    // Mode Badge
    const modeBadge = document.getElementById('modeBadge');
    if (isAdmin) {
        modeBadge.className = 'mode-badge admin';
        modeBadge.textContent = '👑 Administrador - Controle total';
    } else {
        modeBadge.className = 'mode-badge colab';
        modeBadge.textContent = '👤 Colaborador - Apenas visualização';
    }
    
    // Footer
    document.getElementById('footerMode').textContent = isAdmin ? 'Administrador' : 'Colaborador';
    
    // Profile Badge no Header
    const badge = document.getElementById('profileBadgeHeader');
    if (isAdmin) {
        badge.style.display = 'inline-block';
        badge.className = 'profile-badge-app admin';
        badge.textContent = '👑 Admin';
    } else {
        badge.style.display = 'inline-block';
        badge.className = 'profile-badge-app colab';
        badge.textContent = '👤 Colab';
    }
    
    // Menu
    const adminMenu = document.getElementById('adminMenuItems');
    const colabMenu = document.getElementById('colabMenuItems');
    
    if (isAdmin) {
        adminMenu.className = 'admin-menu-items visible';
        colabMenu.className = 'colab-menu-items';
    } else {
        adminMenu.className = 'admin-menu-items';
        colabMenu.className = 'colab-menu-items visible';
    }
    
    // FAB (botão flutuante) - só para admin
    const fab = document.getElementById('fab');
    if (isAdmin) {
        fab.classList.add('visible');
    } else {
        fab.classList.remove('visible');
    }
    
    // Patient Card - editável só para admin
    const patientCard = document.getElementById('patientCard');
    const patientHint = document.getElementById('patientEditHint');
    if (isAdmin) {
        patientCard.classList.add('editable');
        patientHint.style.display = 'block';
    } else {
        patientCard.classList.remove('editable');
        patientHint.style.display = 'none';
    }
    
    // Renderizar tudo
    renderCalendar();
    updateGreeting();
    updatePatientCard();
    renderEmployeeList();
    updateShiftCount();
    updateUI();
    applyTheme();
}

// ============================================
// UPDATE UI - CONTROLA PERMISSÕES
// ============================================
function updateUI() {
    const isAdmin = state.isAdmin;
    
    // Botões de ação (só admin vê)
    const actionButtons = document.querySelectorAll('.emp-edit, .emp-delete, .btn-save, .btn-danger');
    actionButtons.forEach(btn => {
        if (!isAdmin) {
            btn.style.display = 'none';
        } else {
            btn.style.display = '';
        }
    });
    
    // Itens do menu Admin (só admin vê)
    const adminMenuItems = ['menuEmployees', 'menuReports', 'menuBackup', 'menuHistory', 'menuClearMonth', 'menuResetAll'];
    adminMenuItems.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            if (!isAdmin) {
                el.classList.add('disabled');
                el.style.pointerEvents = 'none';
            } else {
                el.classList.remove('disabled');
                el.style.pointerEvents = 'auto';
            }
        }
    });
    
    // Patient Card
    const patientCard = document.getElementById('patientCard');
    if (!isAdmin) {
        patientCard.style.cursor = 'default';
        patientCard.style.opacity = '0.8';
    } else {
        patientCard.style.cursor = 'pointer';
        patientCard.style.opacity = '1';
    }
}

// ============================================
// CALENDÁRIO
// ============================================
function renderCalendar() {
    const daysInMonth = getDaysInMonth(state.currentYear, state.currentMonth);
    const firstDay = getFirstDayOfMonth(state.currentYear, state.currentMonth);
    const today = new Date();
    const todayKey = formatDate(today.getFullYear(), today.getMonth(), today.getDate());
    
    document.getElementById('monthLabel').textContent = `${getMonthName(state.currentMonth)} ${state.currentYear}`;
    document.getElementById('monthTitle').textContent = `${getMonthName(state.currentMonth)} ${state.currentYear}`;
    
    const grid = document.getElementById('calendarGrid');
    grid.innerHTML = '';
    
    // Dias da semana
    const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    dayNames.forEach(name => {
        const div = document.createElement('div');
        div.className = 'day-name';
        div.textContent = name;
        grid.appendChild(div);
    });
    
    // Dias vazios antes do primeiro dia do mês
    for (let i = 0; i < firstDay; i++) {
        const empty = document.createElement('div');
        empty.className = 'day-cell empty';
        grid.appendChild(empty);
    }
    
    const isAdmin = state.isAdmin;
    
    // Dias do mês
    for (let day = 1; day <= daysInMonth; day++) {
        const dateKey = formatDate(state.currentYear, state.currentMonth, day);
        const dayData = state.scaleData[dateKey];
        const nome = dayData ? dayData.nome : '';
        const isToday = dateKey === todayKey;
        
        const cell = document.createElement('div');
        cell.className = 'day-cell';
        cell.dataset.date = dateKey;
        
        let corIndex = -1;
        if (nome) {
            const emp = state.employees.find(e => e.nome === nome);
            corIndex = emp ? emp.cor : -1;
        }
        
        if (corIndex >= 0 && corIndex < 50) {
            cell.classList.add(`color-${corIndex}`);
        } else {
            cell.classList.add('no-color');
        }
        
        if (isToday) {
            cell.classList.add('today');
            const badge = document.createElement('span');
            badge.className = 'today-badge';
            badge.textContent = 'HOJE';
            cell.appendChild(badge);
        }
        
        // Só admin pode editar
        if (!isAdmin) {
            cell.classList.add('readonly');
        }
        
        const num = document.createElement('div');
        num.className = 'day-number';
        num.textContent = day;
        cell.appendChild(num);
        
        const nameDiv = document.createElement('div');
        nameDiv.className = 'employee-name';
        const span = document.createElement('span');
        span.textContent = nome || '—';
        nameDiv.appendChild(span);
        cell.appendChild(nameDiv);
        
        if (nome) {
            const emp = state.employees.find(e => e.nome === nome);
            if (emp && emp.funcao) {
                const funcDiv = document.createElement('div');
                funcDiv.className = 'employee-function';
                funcDiv.textContent = emp.funcao.length > 15 ? emp.funcao.substring(0, 15) + '…' : emp.funcao;
                cell.appendChild(funcDiv);
            }
        }
        
        if (isAdmin) {
            cell.addEventListener('click', function(e) {
                const dateKey2 = this.dataset.date;
                openEditModal(dateKey2);
            });
        }
        
        grid.appendChild(cell);
    }
    
    applySearch();
    updateUI();
}

function updateShiftCount() {
    const days = getDaysInMonth(state.currentYear, state.currentMonth);
    let count = 0;
    for (let d = 1; d <= days; d++) {
        const key = formatDate(state.currentYear, state.currentMonth, d);
        if (state.scaleData[key]) count++;
    }
    document.getElementById('shiftCount').textContent = count;
}

// ============================================
// GREETING (SAUDAÇÃO)
// ============================================
function updateGreeting() {
    const now = new Date();
    const hoje = formatDate(now.getFullYear(), now.getMonth(), now.getDate());
    const data = state.scaleData[hoje];
    const nomeFuncionario = data ? data.nome : null;
    const hora = now.getHours();
    
    let periodo = '';
    if (hora >= 5 && hora < 12) periodo = 'Bom dia';
    else if (hora >= 12 && hora < 18) periodo = 'Boa tarde';
    else periodo = 'Boa noite';
    
    const greetEl = document.getElementById('greetingText');
    const nameDisplay = document.getElementById('greetingName');
    const dateEl = document.getElementById('greetingDate');
    const empName = document.getElementById('employeeNameDisplay');
    const empFunc = document.getElementById('employeeFunctionDisplay');
    const tag = document.getElementById('employeeTag');
    
    const roleLabel = state.isAdmin ? 'Administrador' : 'Colaborador';
    
    if (nomeFuncionario) {
        const emp = state.employees.find(e => e.nome === nomeFuncionario);
        nameDisplay.textContent = nomeFuncionario;
        greetEl.innerHTML = `${periodo}, <span class="highlight-name" id="greetingName">${nomeFuncionario}</span>`;
        document.getElementById('greetingSub').textContent = 'Tenha um ótimo plantão.';
        empName.textContent = nomeFuncionario;
        empFunc.textContent = emp && emp.funcao ? emp.funcao : '';
        tag.style.display = 'inline';
    } else {
        nameDisplay.textContent = roleLabel;
        greetEl.innerHTML = `${periodo}, <span class="highlight-name" id="greetingName">${roleLabel}</span>`;
        document.getElementById('greetingSub').textContent = 'Bem-vindo ao PLANTONIX';
        empName.textContent = '';
        empFunc.textContent = '';
        tag.style.display = 'none';
    }
    
    const diaSemana = WEEKDAYS[now.getDay()];
    dateEl.textContent = `Hoje é ${diaSemana}, ${now.getDate()} de ${getMonthName(now.getMonth())}`;
}

// ============================================
// PATIENT CARD
// ============================================
function updatePatientCard() {
    const display = document.getElementById('patientNameDisplay');
    const details = document.getElementById('patientDetails');
    
    if (state.patientData.nome && state.patientData.nome.trim() !== '') {
        display.innerHTML = state.patientData.nome;
        let detailHTML = '';
        if (state.patientData.quarto) {
            detailHTML += `<span class="detail-item">🏥 ${state.patientData.quarto}</span>`;
        }
        if (state.patientData.obs) {
            detailHTML += `<span class="detail-item">📋 ${state.patientData.obs}</span>`;
        }
        details.innerHTML = detailHTML;
    } else {
        display.innerHTML = '<span class="placeholder">Nenhum paciente cadastrado</span>';
        details.innerHTML = '';
    }
}

// ============================================
// PATIENT MODAL
// ============================================
function openPatientModal() {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem editar o paciente.', 'error');
        return;
    }
    
    document.getElementById('patientInput').value = state.patientData.nome || '';
    document.getElementById('patientRoom').value = state.patientData.quarto || '';
    document.getElementById('patientObs').value = state.patientData.obs || '';
    openModal('patientModal');
}

async function savePatientModal() {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem salvar alterações.', 'error');
        return;
    }
    
    state.patientData.nome = document.getElementById('patientInput').value.trim();
    state.patientData.quarto = document.getElementById('patientRoom').value.trim();
    state.patientData.obs = document.getElementById('patientObs').value.trim();
    
    await addHistory(`Atualizou paciente: ${state.patientData.nome || 'removido'}`);
    await saveToCloud();
    closeModal('patientModal');
    updatePatientCard();
    showToast('✅ Paciente atualizado!', 'success');
}

// ============================================
// EMPLOYEE LIST
// ============================================
function renderEmployeeList() {
    const list = document.getElementById('employeeList');
    if (!list) return;
    
    if (state.employees.length === 0) {
        list.innerHTML = '<p style="text-align:center;color:var(--text-tertiary);padding:20px;">Nenhum colaborador cadastrado</p>';
        return;
    }
    
    const isAdmin = state.isAdmin;
    
    list.innerHTML = state.employees.map((emp) => {
        const color = COLORS[emp.cor] || '#cccccc';
        return `<div class="employee-item">
            <div class="emp-info">
                <span class="emp-name">${emp.nome}</span>
                <span class="emp-details">${emp.funcao || '—'} • ${emp.telefone || '—'}</span>
            </div>
            <div class="emp-color-preview" style="background:${color};"></div>
            <div class="emp-actions">
                ${isAdmin ? `<button class="emp-edit" onclick="editEmployee('${emp.id}')">✏️</button>` : ''}
                ${isAdmin ? `<button class="emp-delete" onclick="deleteEmployee('${emp.id}')">🗑️</button>` : ''}
            </div>
        </div>`;
    }).join('');
}

// ============================================
// EDIT MODAL - ESCALA
// ============================================
function openEditModal(dateKey) {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem editar a escala.', 'error');
        return;
    }
    
    state.editingDate = dateKey;
    const parts = dateKey.split('-');
    const year = parseInt(parts[0]);
    const month = parseInt(parts[1]) - 1;
    const day = parseInt(parts[2]);
    document.getElementById('modalDate').textContent = `Dia ${day} de ${getMonthName(month)} ${year}`;
    
    const dayData = state.scaleData[dateKey];
    const currentName = dayData ? dayData.nome : '';
    
    const select = document.getElementById('modalEmployeeSelect');
    select.innerHTML = '<option value="">Selecione um colaborador</option>';
    
    if (currentName) {
        const removeOpt = document.createElement('option');
        removeOpt.value = '___REMOVER___';
        removeOpt.textContent = '🗑️ Remover colaborador';
        select.appendChild(removeOpt);
    }
    
    state.employees.forEach(emp => {
        const opt = document.createElement('option');
        opt.value = emp.nome;
        opt.textContent = `${emp.nome} ${emp.funcao ? `(${emp.funcao})` : ''}`;
        if (emp.nome === currentName) opt.selected = true;
        select.appendChild(opt);
    });
    
    document.getElementById('modalNameInput').value = currentName || '';
    document.getElementById('modalNameInput').placeholder = 'Ou digite um novo nome';
    
    openModal('editModal');
}

async function saveEditModal() {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem salvar alterações.', 'error');
        return;
    }
    
    const dateKey = state.editingDate;
    if (!dateKey) return;
    
    const selected = document.getElementById('modalEmployeeSelect').value;
    const typed = document.getElementById('modalNameInput').value.trim();
    
    if (selected === '___REMOVER___') {
        delete state.scaleData[dateKey];
        await addHistory(`Removeu colaborador do dia ${dateKey}`);
        await saveToCloud();
        closeModal('editModal');
        renderCalendar();
        updateGreeting();
        showToast('✅ Colaborador removido!', 'success');
        return;
    }
    
    const nome = selected || typed;
    
    if (nome === '') {
        delete state.scaleData[dateKey];
        await addHistory(`Removeu colaborador do dia ${dateKey}`);
    } else {
        let cor = getEmployeeColor(nome);
        if (cor === -1) {
            const usedColors = state.employees.map(e => e.cor);
            for (let i = 0; i < 50; i++) {
                if (!usedColors.includes(i)) {
                    cor = i;
                    break;
                }
            }
            if (cor === -1) cor = 0;
            
            const id = 'emp_' + Date.now();
            state.employees.push({ id, nome, telefone: '', funcao: '', cor: cor });
            renderEmployeeList();
        }
        
        state.scaleData[dateKey] = { nome: nome, cor: cor };
        await addHistory(`Adicionou ${nome} no dia ${dateKey}`);
    }
    
    await saveToCloud();
    closeModal('editModal');
    renderCalendar();
    updateGreeting();
    showToast('✅ Dia atualizado!', 'success');
}

// ============================================
// EMPLOYEE CRUD (ADMIN)
// ============================================
async function addEmployee() {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem adicionar colaboradores.', 'error');
        return;
    }
    
    const nome = document.getElementById('empName').value.trim();
    const telefone = document.getElementById('empPhone').value.trim();
    const funcao = document.getElementById('empRole').value.trim();
    const email = document.getElementById('empEmail').value.trim();
    const password = document.getElementById('empPassword').value.trim();
    const selectedColor = parseInt(document.getElementById('empAddBtn').dataset.selectedColor) || 0;
    
    if (!nome || !email || !password) {
        showToast('❌ Preencha nome, e-mail e senha.', 'error');
        return;
    }
    
    if (password.length < 6) {
        showToast('❌ A senha deve ter pelo menos 6 caracteres.', 'error');
        return;
    }
    
    try {
        // Criar usuário no Auth
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;
        
        // Salvar no Firestore
        await db.collection('empresas')
            .doc(state.companyId)
            .collection('usuarios')
            .doc(user.uid)
            .set({
                nome: nome,
                email: email,
                perfil: 'colaborador',
                ativo: true,
                criadoEm: getTimestamp()
            });
        
        // Adicionar à lista de colaboradores
        const newEmp = {
            id: 'emp_' + Date.now(),
            nome,
            telefone,
            funcao,
            cor: selectedColor,
            uid: user.uid,
            email: email,
            ativo: true
        };
        
        state.employees.push(newEmp);
        
        // Salvar no Firestore
        await addEmployee(state.companyId, newEmp);
        
        await addHistory(`Adicionou colaborador: ${nome} (${email})`);
        await saveToCloud();
        
        renderEmployeeList();
        renderCalendar();
        
        // Limpar campos
        document.getElementById('empName').value = '';
        document.getElementById('empPhone').value = '';
        document.getElementById('empRole').value = '';
        document.getElementById('empEmail').value = '';
        document.getElementById('empPassword').value = '';
        
        showToast(`✅ ${nome} adicionado como colaborador!`, 'success');
        
    } catch (error) {
        console.error('Erro ao adicionar colaborador:', error);
        let message = '❌ Erro ao criar conta do colaborador.';
        if (error.code === 'auth/email-already-in-use') {
            message = '❌ Este e-mail já está em uso.';
        }
        showToast(message, 'error');
    }
}

function editEmployee(id) {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem editar colaboradores.', 'error');
        return;
    }
    
    const emp = state.employees.find(e => e.id === id);
    if (!emp) return;
    
    document.getElementById('empName').value = emp.nome;
    document.getElementById('empPhone').value = emp.telefone || '';
    document.getElementById('empRole').value = emp.funcao || '';
    document.getElementById('empEmail').value = emp.email || '';
    document.getElementById('empPassword').value = '';
    document.getElementById('empPassword').placeholder = 'Deixe em branco para manter a senha atual';
    
    const selectedColor = emp.cor || 0;
    document.getElementById('empAddBtn').dataset.selectedColor = selectedColor;
    
    const palette = document.getElementById('colorPalette');
    palette.querySelectorAll('.color-option').forEach(el => {
        const idx = parseInt(el.dataset.colorIndex);
        el.classList.toggle('selected', idx === selectedColor);
    });
    
    const addBtn = document.getElementById('empAddBtn');
    addBtn.textContent = '💾 Atualizar';
    addBtn.dataset.editId = id;
}

async function updateEmployee(id) {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem atualizar colaboradores.', 'error');
        return;
    }
    
    const nome = document.getElementById('empName').value.trim();
    const telefone = document.getElementById('empPhone').value.trim();
    const funcao = document.getElementById('empRole').value.trim();
    const email = document.getElementById('empEmail').value.trim();
    const cor = parseInt(document.getElementById('empAddBtn').dataset.selectedColor) || 0;
    
    if (!nome) {
        showToast('❌ Digite o nome.', 'error');
        return;
    }
    
    const emp = state.employees.find(e => e.id === id);
    if (!emp) return;
    
    const oldNome = emp.nome;
    emp.nome = nome;
    emp.telefone = telefone;
    emp.funcao = funcao;
    emp.cor = cor;
    if (email) emp.email = email;
    
    // Atualizar escala
    for (const key in state.scaleData) {
        if (state.scaleData[key].nome === oldNome) {
            state.scaleData[key].nome = nome;
            state.scaleData[key].cor = cor;
        }
    }
    
    // Atualizar no Firestore
    await updateEmployee(state.companyId, id, emp);
    
    await addHistory(`Atualizou colaborador: ${oldNome} → ${nome}`);
    await saveToCloud();
    
    renderEmployeeList();
    renderCalendar();
    
    const addBtn = document.getElementById('empAddBtn');
    addBtn.textContent = '➕ Adicionar';
    delete addBtn.dataset.editId;
    
    document.getElementById('empName').value = '';
    document.getElementById('empPhone').value = '';
    document.getElementById('empRole').value = '';
    document.getElementById('empEmail').value = '';
    document.getElementById('empPassword').value = '';
    
    showToast('✅ Colaborador atualizado!', 'success');
}

async function deleteEmployee(id) {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem excluir colaboradores.', 'error');
        return;
    }
    
    if (!confirm('Remover este colaborador?')) return;
    const emp = state.employees.find(e => e.id === id);
    if (!emp) return;
    
    state.employees = state.employees.filter(e => e.id !== id);
    
    // Remover da escala
    for (const key in state.scaleData) {
        if (state.scaleData[key].nome === emp.nome) {
            delete state.scaleData[key];
        }
    }
    
    // Remover do Firestore
    await deleteEmployee(state.companyId, id);
    
    await addHistory(`Removeu colaborador: ${emp.nome}`);
    await saveToCloud();
    
    renderEmployeeList();
    renderCalendar();
    showToast('🗑️ Colaborador removido.', 'info');
}

// ============================================
// COMPANY NAME
// ============================================
function editCompanyName() {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem editar o nome da empresa.', 'error');
        return;
    }
    
    document.getElementById('companyInput').value = state.companyData ? state.companyData.nome : '';
    openModal('companyModal');
}

async function saveCompanyName() {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem salvar alterações.', 'error');
        return;
    }
    
    const name = document.getElementById('companyInput').value.trim();
    if (name) {
        await db.collection('empresas')
            .doc(state.companyId)
            .update({
                nome: name,
                atualizadoEm: getTimestamp()
            });
        
        state.companyData.nome = name;
        await addHistory(`Alterou nome da empresa para: ${name}`);
        
        renderApp();
        showToast('✅ Nome atualizado!', 'success');
    }
    closeModal('companyModal');
}

// ============================================
// COLOR PALETTE
// ============================================
function renderColorPalette() {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem gerenciar colaboradores.', 'error');
        return;
    }
    
    const palette = document.getElementById('colorPalette');
    if (!palette) return;
    
    const selectedColor = parseInt(document.getElementById('empAddBtn').dataset.selectedColor) || 0;
    
    palette.innerHTML = '';
    
    COLORS.forEach((color, index) => {
        const div = document.createElement('div');
        div.className = 'color-option' + (index === selectedColor ? ' selected' : '');
        div.style.background = color;
        div.dataset.colorIndex = index;
        
        div.addEventListener('click', function() {
            const idx = parseInt(this.dataset.colorIndex);
            palette.querySelectorAll('.color-option').forEach(el => el.classList.remove('selected'));
            this.classList.add('selected');
            document.getElementById('empAddBtn').dataset.selectedColor = idx;
            state.selectedColor = idx;
        });
        
        const check = document.createElement('span');
        check.className = 'check-mark';
        check.textContent = '✓';
        div.appendChild(check);
        
        palette.appendChild(div);
    });
}

// ============================================
// THEME (CLARO/ESCURO)
// ============================================
function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.getElementById('themeToggle').textContent = state.theme === 'light' ? '🌙' : '☀️';
}

// ============================================
// SEARCH (BUSCA)
// ============================================
function applySearch() {
    const term = state.searchTerm.toLowerCase().trim();
    const cells = document.querySelectorAll('.day-cell:not(.empty)');
    cells.forEach(cell => {
        const nameEl = cell.querySelector('.employee-name span');
        const name = nameEl ? nameEl.textContent || '' : '';
        const matches = name.toLowerCase().includes(term);
        cell.style.display = matches ? '' : 'none';
    });
}

function clearSearch() {
    state.searchTerm = '';
    document.getElementById('searchInput').value = '';
    document.getElementById('searchClear').style.display = 'none';
    const cells = document.querySelectorAll('.day-cell:not(.empty)');
    cells.forEach(cell => cell.style.display = '');
}

// ============================================
// CONNECTION STATUS (OFFLINE/ONLINE)
// ============================================
function updateConnectionStatus() {
    const statusEl = document.getElementById('connectionStatus');
    if (navigator.onLine) {
        statusEl.style.display = 'none';
    } else {
        statusEl.style.display = 'block';
        statusEl.style.background = '#fef3c7';
        statusEl.style.color = '#92400e';
        statusEl.textContent = '📡 Offline - Alterações serão salvas quando a conexão voltar';
    }
}

// ============================================
// PRINT SCALE (IMPRIMIR)
// ============================================
function printScale() {
    const month = state.currentMonth;
    const year = state.currentYear;
    const days = getDaysInMonth(year, month);
    
    let html = `
        <html>
        <head>
            <title>Escala - ${getMonthName(month)} ${year}</title>
            <style>
                body { font-family: Arial, sans-serif; padding: 20px; max-width: 800px; margin: 0 auto; }
                h1 { text-align: center; color: #2d4059; font-size: 24px; }
                h2 { text-align: center; color: #6b7a8f; font-size: 18px; font-weight: 400; }
                .company-info { text-align: center; color: #666; margin-bottom: 20px; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #ddd; padding: 10px; text-align: center; }
                th { background: #2d4059; color: white; }
                .weekend { background: #f5f5f5; }
                .footer { text-align: center; margin-top: 30px; color: #999; font-size: 12px; }
                @media print {
                    body { padding: 10px; }
                    .no-print { display: none; }
                }
            </style>
        </head>
        <body>
            <h1>📋 PLANTONIX - Escala de Plantões</h1>
            <h2>${state.companyData ? state.companyData.nome : 'Minha Empresa'}</h2>
            <div class="company-info">${getMonthName(month)} ${year}</div>
            <table>
                <thead>
                    <tr>
                        <th>Dia</th>
                        <th>Colaborador</th>
                        <th>Função</th>
                    </tr>
                </thead>
                <tbody>
    `;
    
    for (let d = 1; d <= days; d++) {
        const key = formatDate(year, month, d);
        const data = state.scaleData[key];
        const date = new Date(year, month, d);
        const isWeekend = date.getDay() === 0 || date.getDay() === 6;
        
        let nome = data ? data.nome : '—';
        let funcao = '';
        if (data && data.nome) {
            const emp = state.employees.find(e => e.nome === data.nome);
            funcao = emp ? emp.funcao : '';
        }
        
        html += `
            <tr class="${isWeekend ? 'weekend' : ''}">
                <td>${d}</td>
                <td>${nome}</td>
                <td>${funcao}</td>
            </tr>
        `;
    }
    
    html += `
                </tbody>
            </table>
            <div class="footer">
                <p>Gerado por PLANTONIX em ${new Date().toLocaleDateString()}</p>
                <p style="font-size:10px;color:#ccc;">PLANTONIX - Sistema de Gestão de Escalas</p>
            </div>
            <button class="no-print" onclick="window.print()" style="padding:10px 20px;background:#2d4059;color:white;border:none;border-radius:8px;cursor:pointer;margin-top:20px;font-size:16px;">
                🖨️ Imprimir
            </button>
            <button class="no-print" onclick="window.close()" style="padding:10px 20px;background:#999;color:white;border:none;border-radius:8px;cursor:pointer;margin-top:20px;font-size:16px;margin-left:10px;">
                Fechar
            </button>
        </body>
        </html>
    `;
    
    const win = window.open('', '_blank', 'width=800,height=600');
    win.document.write(html);
    win.document.close();
}

// ============================================
// REPORTS (RELATÓRIOS)
// ============================================
function openReportsModal() {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem ver relatórios.', 'error');
        return;
    }
    
    const monthSelect = document.getElementById('reportMonth');
    const yearSelect = document.getElementById('reportYear');
    monthSelect.innerHTML = MONTHS.map((m, i) => 
        `<option value="${i}" ${i === state.currentMonth ? 'selected' : ''}>${m}</option>`
    ).join('');
    yearSelect.innerHTML = [2024,2025,2026,2027,2028].map(y => 
        `<option value="${y}" ${y === state.currentYear ? 'selected' : ''}>${y}</option>`
    ).join('');
    generateReports();
    openModal('reportsModal');
}

function generateReports() {
    const month = parseInt(document.getElementById('reportMonth').value);
    const year = parseInt(document.getElementById('reportYear').value);
    const days = getDaysInMonth(year, month);
    const stats = {};
    let totalShifts = 0, totalHours = 0;
    
    for (let d = 1; d <= days; d++) {
        const key = formatDate(year, month, d);
        const data = state.scaleData[key];
        if (data && data.nome && data.nome.trim() !== '') {
            if (!stats[data.nome]) stats[data.nome] = { shifts: 0, hours: 0 };
            stats[data.nome].shifts++;
            totalShifts++;
            stats[data.nome].hours += 12;
            totalHours += 12;
        }
    }
    
    document.getElementById('statTotal').textContent = totalShifts;
    document.getElementById('statEmployees').textContent = Object.keys(stats).length;
    document.getElementById('statHours').textContent = `${totalHours}h`;
    
    const names = Object.keys(stats);
    const maxShifts = Math.max(...Object.values(stats).map(s => s.shifts), 1);
    const chart = document.getElementById('reportChart');
    chart.innerHTML = names.map(name => {
        const pct = (stats[name].shifts / maxShifts) * 100;
        return `<div class="chart-bar-wrapper">
            <div class="chart-bar" style="height: ${Math.max(pct, 4)}%; min-height: 12px;"></div>
            <div class="chart-bar-label" title="${name}">${name.length > 10 ? name.substring(0, 10) + '…' : name}</div>
            <div class="chart-bar-value">${stats[name].shifts}</div>
        </div>`;
    }).join('');
}

function exportCSV() {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem exportar relatórios.', 'error');
        return;
    }
    
    const month = parseInt(document.getElementById('reportMonth').value);
    const year = parseInt(document.getElementById('reportYear').value);
    const days = getDaysInMonth(year, month);
    const stats = {};
    
    for (let d = 1; d <= days; d++) {
        const key = formatDate(year, month, d);
        const data = state.scaleData[key];
        if (data && data.nome) {
            if (!stats[data.nome]) stats[data.nome] = { shifts: 0, hours: 0 };
            stats[data.nome].shifts++;
            stats[data.nome].hours += 12;
        }
    }
    
    let csv = 'Colaborador,Plantões,Horas\n';
    for (const [name, data] of Object.entries(stats)) {
        csv += `${name},${data.shifts},${data.hours}h\n`;
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `relatorio_${year}_${month+1}.csv`;
    link.click();
    showToast('📤 CSV exportado!', 'success');
}

// ============================================
// BACKUP
// ============================================
function exportBackup() {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem fazer backup.', 'error');
        return;
    }
    
    const data = {
        version: '6.0',
        date: new Date().toISOString(),
        companyData: state.companyData,
        employees: state.employees,
        scaleData: state.scaleData,
        patientData: state.patientData,
        history: state.history,
        avisos: state.avisos
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `plantonix_backup_${formatDate(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('✅ Backup exportado!', 'success');
    const status = document.getElementById('backupStatus');
    status.textContent = '✅ Backup exportado com sucesso!';
    status.className = 'backup-status success';
    status.style.display = 'block';
}

function importBackup(event) {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem importar backup.', 'error');
        return;
    }
    
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = async function(e) {
        try {
            const data = JSON.parse(e.target.result);
            if (!data.employees || !data.scaleData) {
                throw new Error('Arquivo inválido');
            }
            
            if (!confirm('⚠️ Isso vai substituir todos os dados. Continuar?')) return;
            
            state.employees = data.employees || [];
            state.scaleData = data.scaleData || {};
            state.patientData = data.patientData || { nome: '', quarto: '', obs: '' };
            if (data.history) state.history = data.history;
            if (data.avisos) state.avisos = data.avisos;
            
            await saveToCloud();
            renderApp();
            renderEmployeeList();
            updatePatientCard();
            
            showToast('✅ Backup restaurado!', 'success');
            const status = document.getElementById('backupStatus');
            status.textContent = '✅ Backup restaurado com sucesso!';
            status.className = 'backup-status success';
            status.style.display = 'block';
        } catch (err) {
            showToast('❌ Erro ao restaurar backup.', 'error');
            const status = document.getElementById('backupStatus');
            status.textContent = '❌ Erro: ' + err.message;
            status.className = 'backup-status error';
            status.style.display = 'block';
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

// ============================================
// HISTORY (HISTÓRICO)
// ============================================
function renderHistory() {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem ver o histórico.', 'error');
        return;
    }
    
    const list = document.getElementById('historyList');
    if (state.history.length === 0) {
        list.innerHTML = '<p style="text-align:center;color:var(--text-tertiary);padding:20px;">Nenhuma alteração registrada</p>';
        return;
    }
    list.innerHTML = state.history.map(item => `
        <div class="history-item">
            <span class="history-action">${item.action}</span>
            <span class="history-date">${item.data}</span>
        </div>
    `).join('');
}

// ============================================
// CHANGE PASSWORD (ALTERAR SENHA)
// ============================================
async function changePassword() {
    const current = document.getElementById('currentPassword').value;
    const newPass = document.getElementById('newPassword').value;
    const confirm = document.getElementById('confirmPassword').value;
    const errorEl = document.getElementById('changePasswordError');
    
    errorEl.style.display = 'none';
    
    if (!current || !newPass || !confirm) {
        errorEl.textContent = '❌ Preencha todos os campos.';
        errorEl.style.display = 'block';
        return;
    }
    
    if (newPass !== confirm) {
        errorEl.textContent = '❌ As senhas não coincidem.';
        errorEl.style.display = 'block';
        return;
    }
    
    if (newPass.length < 6) {
        errorEl.textContent = '❌ A nova senha deve ter pelo menos 6 caracteres.';
        errorEl.style.display = 'block';
        return;
    }
    
    try {
        await changeUserPassword(current, newPass);
        closeModal('changePasswordModal');
        showToast('✅ Senha alterada com sucesso!', 'success');
        await addHistory('Alterou a senha do usuário');
    } catch (error) {
        if (error.code === 'auth/wrong-password') {
            errorEl.textContent = '❌ Senha atual incorreta.';
        } else {
            errorEl.textContent = '❌ Erro ao alterar senha. Tente novamente.';
        }
        errorEl.style.display = 'block';
    }
}

// ============================================
// RESET ALL DATA (RESETAR TUDO)
// ============================================
async function resetAllData() {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem resetar os dados.', 'error');
        return;
    }
    
    if (!confirm('⚠️ ATENÇÃO! Resetar TODOS os dados?')) return;
    if (!confirm('🔄 Última chance? Esta ação não pode ser desfeita.')) return;
    
    state.employees = [];
    state.scaleData = {};
    state.patientData = { nome: '', quarto: '', obs: '' };
    state.history = [];
    state.avisos = [];
    
    await addHistory('Resetou todos os dados');
    await saveToCloud();
    renderApp();
    renderEmployeeList();
    updatePatientCard();
    showToast('🔄 Todos os dados resetados.', 'info');
}

// ============================================
// CLEAR MONTH (LIMPAR MÊS)
// ============================================
async function clearMonth() {
    if (!state.isAdmin) {
        showToast('🔒 Apenas Administradores podem limpar o mês.', 'error');
        return;
    }
    
    if (!confirm(`🗑️ Limpar todos os dados de ${getMonthName(state.currentMonth)} ${state.currentYear}?`)) return;
    const days = getDaysInMonth(state.currentYear, state.currentMonth);
    for (let d = 1; d <= days; d++) {
        const key = formatDate(state.currentYear, state.currentMonth, d);
        delete state.scaleData[key];
    }
    await addHistory(`Limpou o mês ${getMonthName(state.currentMonth)} ${state.currentYear}`);
    await saveToCloud();
    renderCalendar();
    showToast('🗑️ Mês limpo!', 'info');
}

// ============================================
// SHARE SCALE (COMPARTILHAR)
// ============================================
async function shareScale() {
    const text = `📋 Escala PLANTONIX - ${getMonthName(state.currentMonth)} ${state.currentYear}\n\n`;
    let scaleText = text;
    const days = getDaysInMonth(state.currentYear, state.currentMonth);
    for (let d = 1; d <= days; d++) {
        const key = formatDate(state.currentYear, state.currentMonth, d);
        const data = state.scaleData[key];
        if (data && data.nome) {
            scaleText += `📅 Dia ${d}: ${data.nome}\n`;
        }
    }
    
    if (navigator.share) {
        try {
            await navigator.share({ title: 'Escala PLANTONIX', text: scaleText });
        } catch (e) {}
    } else {
        try {
            await navigator.clipboard.writeText(scaleText);
            showToast('📋 Escala copiada!', 'success');
        } catch (e) {
            showToast('📋 ' + scaleText.substring(0, 100) + '...', 'info');
        }
    }
}

// ============================================
// AD CLICK (ANÚNCIO)
// ============================================
function showAdClick() {
    showToast('📱 Obrigado por apoiar o PLANTONIX!', 'success');
}

// ============================================
// MODAL HELPERS (ABRIR/FECHAR JANELAS)
// ============================================
function openModal(id) {
    document.getElementById(id).classList.add('active');
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
}

// ============================================
// INICIALIZAÇÃO QUANDO A PÁGINA CARREGA
// ============================================
document.addEventListener('DOMContentLoaded', function() {
    applyTheme();
    selectProfileLogin('admin');
    switchTab('login');
    
    // Theme toggle (claro/escuro)
    document.getElementById('themeToggle').addEventListener('click', function() {
        state.theme = state.theme === 'light' ? 'dark' : 'light';
        localStorage.setItem('plantonix_theme', state.theme);
        applyTheme();
    });
    
    // Menu toggle (abrir/fechar menu)
    document.getElementById('menuIcon').addEventListener('click', function(e) {
        e.stopPropagation();
        document.getElementById('menuDropdown').classList.toggle('active');
    });
    document.addEventListener('click', function(e) {
        const menu = document.getElementById('menuDropdown');
        const icon = document.getElementById('menuIcon');
        if (!menu.contains(e.target) && e.target !== icon) {
            menu.classList.remove('active');
        }
    });
    
    // Menu items - Admin
    document.getElementById('menuEmployees').addEventListener('click', function() {
        document.getElementById('menuDropdown').classList.remove('active');
        if (!state.isAdmin) {
            showToast('🔒 Apenas Administradores podem gerenciar colaboradores.', 'error');
            return;
        }
        renderColorPalette();
        openModal('employeesModal');
    });
    
    document.getElementById('menuReports').addEventListener('click', function() {
        document.getElementById('menuDropdown').classList.remove('active');
        openReportsModal();
    });
    
    document.getElementById('menuBackup').addEventListener('click', function() {
        document.getElementById('menuDropdown').classList.remove('active');
        if (!state.isAdmin) {
            showToast('🔒 Apenas Administradores podem fazer backup.', 'error');
            return;
        }
        document.getElementById('backupStatus').style.display = 'none';
        openModal('backupModal');
    });
    
    document.getElementById('menuHistory').addEventListener('click', function() {
        document.getElementById('menuDropdown').classList.remove('active');
        renderHistory();
        openModal('historyModal');
    });
    
    document.getElementById('menuPrint').addEventListener('click', function() {
        document.getElementById('menuDropdown').classList.remove('active');
        printScale();
    });
    
    document.getElementById('menuChangePassword').addEventListener('click', function() {
        document.getElementById('menuDropdown').classList.remove('active');
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';
        document.getElementById('changePasswordError').style.display = 'none';
        openModal('changePasswordModal');
    });
    
    document.getElementById('menuShare').addEventListener('click', function() {
        document.getElementById('menuDropdown').classList.remove('active');
        shareScale();
    });
    
    document.getElementById('menuClearMonth').addEventListener('click', function() {
        document.getElementById('menuDropdown').classList.remove('active');
        clearMonth();
    });
    
    document.getElementById('menuResetAll').addEventListener('click', function() {
        document.getElementById('menuDropdown').classList.remove('active');
        resetAllData();
    });
    
    // Menu items - Colaborador
    document.getElementById('menuColabPrint').addEventListener('click', function() {
        document.getElementById('menuDropdown').classList.remove('active');
        printScale();
    });
    
    document.getElementById('menuColabShare').addEventListener('click', function() {
        document.getElementById('menuDropdown').classList.remove('active');
        shareScale();
    });
    
    document.getElementById('menuColabChangePassword').addEventListener('click', function() {
        document.getElementById('menuDropdown').classList.remove('active');
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';
        document.getElementById('changePasswordError').style.display = 'none';
        openModal('changePasswordModal');
    });
    
    // Employee Add button
    document.getElementById('empAddBtn').addEventListener('click', function() {
        const editId = this.dataset.editId;
        if (editId) {
            updateEmployee(editId);
        } else {
            addEmployee();
        }
    });
    
    // Month navigation (navegar entre meses)
    document.getElementById('prevMonthBtn').addEventListener('click', function() {
        state.currentMonth--;
        if (state.currentMonth < 0) { state.currentMonth = 11; state.currentYear--; }
        renderCalendar();
    });
    
    document.getElementById('nextMonthBtn').addEventListener('click', function() {
        state.currentMonth++;
        if (state.currentMonth > 11) { state.currentMonth = 0; state.currentYear++; }
        renderCalendar();
    });
    
    // Search (busca)
    document.getElementById('searchInput').addEventListener('input', function(e) {
        state.searchTerm = e.target.value;
        document.getElementById('searchClear').style.display = state.searchTerm ? 'block' : 'none';
        applySearch();
    });
    
    document.getElementById('searchClear').addEventListener('click', clearSearch);
    
    // FAB (botão flutuante)
    document.getElementById('fabMain').addEventListener('click', function() {
        if (!state.isAdmin) return;
        this.classList.toggle('open');
        document.getElementById('fabActions').classList.toggle('open');
    });
    
    document.getElementById('fabNewShift').addEventListener('click', function() {
        if (!state.isAdmin) return;
        document.getElementById('fabMain').classList.remove('open');
        document.getElementById('fabActions').classList.remove('open');
        const today = new Date();
        const key = formatDate(today.getFullYear(), today.getMonth(), today.getDate());
        openEditModal(key);
    });
    
    document.getElementById('fabNewEmployee').addEventListener('click', function() {
        if (!state.isAdmin) return;
        document.getElementById('fabMain').classList.remove('open');
        document.getElementById('fabActions').classList.remove('open');
        renderColorPalette();
        openModal('employeesModal');
    });
    
    document.getElementById('fabEditPatient').addEventListener('click', function() {
        if (!state.isAdmin) return;
        document.getElementById('fabMain').classList.remove('open');
        document.getElementById('fabActions').classList.remove('open');
        openPatientModal();
    });
    
    document.getElementById('fabPrint').addEventListener('click', function() {
        document.getElementById('fabMain').classList.remove('open');
        document.getElementById('fabActions').classList.remove('open');
        printScale();
    });
    
    // Modal close on outside click
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', function(e) {
            if (e.target === this) {
                this.classList.remove('active');
            }
        });
    });
    
    // Reports (relatórios)
    document.getElementById('reportMonth').addEventListener('change', generateReports);
    document.getElementById('reportYear').addEventListener('change', generateReports);
    
    // Connection status (status da internet)
    window.addEventListener('online', updateConnectionStatus);
    window.addEventListener('offline', updateConnectionStatus);
    updateConnectionStatus();
    
    // ===== LOGIN COM GOOGLE (POPUP) =====
    auth.getRedirectResult().then((result) => {
        if (result.user) {
            console.log('✅ Usuário logado com Google via redirect:', result.user.email);
        }
    }).catch((error) => {
        console.error('❌ Erro no redirect do Google:', error);
    });
    
    // ===== AUTH STATE LISTENER (monitora login/logout) =====
    auth.onAuthStateChanged(async (user) => {
        if (user) {
            state.currentUser = user;
            
            const result = await findUserByEmail(user.email);
            
            if (result) {
                state.companyId = result.companyId;
                state.userData = result.userData;
                state.isAdmin = result.userData.perfil === 'administrador';
                state.profile = result.userData.perfil;
                
                await loadAndRenderData();
                renderApp();
                showApp();
            } else {
                showToast('⚠️ Nenhuma empresa encontrada para este usuário.', 'error');
                await logoutUser();
            }
        } else {
            state.currentUser = null;
            state.companyId = null;
            state.isLoaded = false;
            state.isAdmin = false;
            state.profile = null;
            state.userData = null;
            state.employees = [];
            state.scaleData = {};
            showLoginScreen();
            switchTab('login');
        }
    });
});

console.log('☁️ PLANTONIX v6.0 carregado!');
console.log('👑 Administrador: admin@plantonix.com / 123456');
console.log('👤 Colaborador: colab@plantonix.com / 123456');
console.log('💡 Selecione o perfil antes de fazer login ou criar conta!');
console.log('🔒 Permissões aplicadas automaticamente após login.');
console.log('🔄 Sincronização em tempo real ativada!');