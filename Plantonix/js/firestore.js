// ============================================
// js/firestore.js - OPERAÇÕES DO BANCO DE DADOS
// ============================================

// ===== CARREGAR TODOS OS DADOS DA EMPRESA =====
async function loadCompanyData(companyId) {
    if (!companyId) return null;
    
    try {
        // 1. Dados da empresa
        const companyDoc = await db.collection('empresas').doc(companyId).get();
        const companyData = companyDoc.exists ? companyDoc.data() : null;
        
        // 2. Lista de colaboradores
        const employeesSnapshot = await db.collection('empresas')
            .doc(companyId)
            .collection('colaboradores')
            .orderBy('nome')
            .get();
        
        const employees = [];
        employeesSnapshot.forEach(doc => {
            employees.push({ id: doc.id, ...doc.data() });
        });
        
        // 3. Dados da escala
        const scaleDoc = await db.collection('empresas')
            .doc(companyId)
            .collection('escalas')
            .doc('atual')
            .get();
        
        const scaleData = scaleDoc.exists ? scaleDoc.data().dados || {} : {};
        
        // 4. Configurações (paciente)
        const configDoc = await db.collection('empresas')
            .doc(companyId)
            .collection('configuracoes')
            .doc('paciente')
            .get();
        
        const configData = configDoc.exists ? configDoc.data() : { nome: '', quarto: '', obs: '' };
        
        // 5. Avisos
        const avisosSnapshot = await db.collection('empresas')
            .doc(companyId)
            .collection('avisos')
            .orderBy('data', 'desc')
            .limit(10)
            .get();
        
        const avisos = [];
        avisosSnapshot.forEach(doc => {
            avisos.push({ id: doc.id, ...doc.data() });
        });
        
        // 6. Histórico de alterações
        const historySnapshot = await db.collection('empresas')
            .doc(companyId)
            .collection('historico')
            .orderBy('data', 'desc')
            .limit(50)
            .get();
        
        const history = [];
        historySnapshot.forEach(doc => {
            history.push(doc.data());
        });
        
        return {
            companyData,
            employees,
            scaleData,
            configData,
            avisos,
            history
        };
        
    } catch (error) {
        console.error('❌ Erro ao carregar dados:', error);
        throw error;
    }
}

// ===== SALVAR ESCALA =====
async function saveScaleData(companyId, scaleData) {
    if (!companyId) return;
    
    try {
        await db.collection('empresas')
            .doc(companyId)
            .collection('escalas')
            .doc('atual')
            .set({
                dados: scaleData,
                atualizadoEm: getTimestamp()
            });
        
        return true;
        
    } catch (error) {
        console.error('❌ Erro ao salvar escala:', error);
        throw error;
    }
}

// ===== ADICIONAR COLABORADOR =====
async function addEmployee(companyId, employeeData) {
    if (!companyId) return;
    
    try {
        const docRef = await db.collection('empresas')
            .doc(companyId)
            .collection('colaboradores')
            .add({
                ...employeeData,
                criadoEm: getTimestamp()
            });
        
        return docRef.id;
        
    } catch (error) {
        console.error('❌ Erro ao adicionar colaborador:', error);
        throw error;
    }
}

// ===== ATUALIZAR COLABORADOR =====
async function updateEmployee(companyId, employeeId, data) {
    if (!companyId || !employeeId) return;
    
    try {
        await db.collection('empresas')
            .doc(companyId)
            .collection('colaboradores')
            .doc(employeeId)
            .update({
                ...data,
                atualizadoEm: getTimestamp()
            });
        
        return true;
        
    } catch (error) {
        console.error('❌ Erro ao atualizar colaborador:', error);
        throw error;
    }
}

// ===== EXCLUIR COLABORADOR =====
async function deleteEmployee(companyId, employeeId) {
    if (!companyId || !employeeId) return;
    
    try {
        await db.collection('empresas')
            .doc(companyId)
            .collection('colaboradores')
            .doc(employeeId)
            .delete();
        
        return true;
        
    } catch (error) {
        console.error('❌ Erro ao excluir colaborador:', error);
        throw error;
    }
}

// ===== SALVAR CONFIGURAÇÃO =====
async function saveConfig(companyId, configType, data) {
    if (!companyId) return;
    
    try {
        await db.collection('empresas')
            .doc(companyId)
            .collection('configuracoes')
            .doc(configType)
            .set({
                ...data,
                atualizadoEm: getTimestamp()
            });
        
        return true;
        
    } catch (error) {
        console.error('❌ Erro ao salvar configuração:', error);
        throw error;
    }
}

// ===== ADICIONAR AVISO =====
async function addAviso(companyId, titulo, conteudo, autor) {
    if (!companyId) return;
    
    try {
        await db.collection('empresas')
            .doc(companyId)
            .collection('avisos')
            .add({
                titulo: titulo.trim(),
                conteudo: conteudo.trim(),
                data: getTimestamp(),
                autor: autor || 'Administrador'
            });
        
        return true;
        
    } catch (error) {
        console.error('❌ Erro ao adicionar aviso:', error);
        throw error;
    }
}

// ===== ADICIONAR HISTÓRICO =====
async function addHistory(companyId, action, userEmail) {
    if (!companyId) return;
    
    try {
        await db.collection('empresas')
            .doc(companyId)
            .collection('historico')
            .add({
                action: action,
                data: getTimestamp(),
                usuario: userEmail || 'Sistema'
            });
        
        return true;
        
    } catch (error) {
        console.error('❌ Erro ao adicionar histórico:', error);
        return false;
    }
}

// ===== LISTENERS (SINCRONIZAÇÃO EM TEMPO REAL) =====

// Escuta mudanças na escala
function listenScale(companyId, callback) {
    if (!companyId) return null;
    
    return db.collection('empresas')
        .doc(companyId)
        .collection('escalas')
        .doc('atual')
        .onSnapshot((doc) => {
            if (doc.exists) {
                callback(doc.data().dados || {});
            }
        }, (error) => {
            console.error('❌ Erro no listener de escala:', error);
        });
}

// Escuta mudanças nos colaboradores
function listenEmployees(companyId, callback) {
    if (!companyId) return null;
    
    return db.collection('empresas')
        .doc(companyId)
        .collection('colaboradores')
        .orderBy('nome')
        .onSnapshot((snapshot) => {
            const employees = [];
            snapshot.forEach(doc => {
                employees.push({ id: doc.id, ...doc.data() });
            });
            callback(employees);
        }, (error) => {
            console.error('❌ Erro no listener de colaboradores:', error);
        });
}

console.log('✅ Módulo Firestore carregado!');