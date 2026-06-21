// ============================================
// js/auth.js - AUTENTICAÇÃO (LOGIN E CADASTRO)
// ============================================

// ===== BUSCAR USUÁRIO POR E-MAIL =====
// Esta função procura o usuário no banco de dados
async function findUserByEmail(email) {
    if (!email) return null;
    
    const emailLower = email.trim().toLowerCase();
    
    try {
        // Tenta encontrar em qualquer empresa
        const userQuery = await db.collectionGroup('usuarios')
            .where('email', '==', emailLower)
            .get();
        
        if (!userQuery.empty) {
            const doc = userQuery.docs[0];
            const pathParts = doc.ref.path.split('/');
            const companyId = pathParts[1]; // Pega o ID da empresa
            
            return {
                userData: doc.data(),
                companyId: companyId,
                doc: doc
            };
        }
        
        // Se não encontrou, busca empresa por empresa (fallback)
        const empresasSnapshot = await db.collection('empresas').get();
        
        for (const empresaDoc of empresasSnapshot.docs) {
            const userDoc = await empresaDoc.ref
                .collection('usuarios')
                .where('email', '==', emailLower)
                .get();
            
            if (!userDoc.empty) {
                return {
                    userData: userDoc.docs[0].data(),
                    companyId: empresaDoc.id,
                    doc: userDoc.docs[0]
                };
            }
        }
        
        return null; // Usuário não encontrado
        
    } catch (error) {
        console.error('❌ Erro ao buscar usuário:', error);
        return null;
    }
}

// ===== FAZER LOGIN =====
async function loginUser(email, password) {
    try {
        const emailClean = email.trim().toLowerCase();
        
        // 1. Autenticar no Firebase
        const userCredential = await auth.signInWithEmailAndPassword(emailClean, password);
        const user = userCredential.user;
        
        // 2. Buscar os dados do usuário no Firestore
        const result = await findUserByEmail(emailClean);
        
        if (!result) {
            await auth.signOut();
            throw new Error('Usuário não encontrado. Crie uma conta primeiro.');
        }
        
        // 3. Retornar os dados completos
        return {
            user: user,
            userData: result.userData,
            companyId: result.companyId,
            profile: result.userData.perfil // 'administrador' ou 'colaborador'
        };
        
    } catch (error) {
        console.error('❌ Erro no login:', error);
        throw error;
    }
}

// ===== CADASTRO DO ADMINISTRADOR =====
async function signupAdmin(email, password, nome, companyName, subname) {
    try {
        const emailClean = email.trim().toLowerCase();
        const companyCode = generateCompanyCode();
        const companyId = generateCompanyId();
        
        // 1. Criar usuário no Authentication
        const userCredential = await auth.createUserWithEmailAndPassword(emailClean, password);
        const user = userCredential.user;
        
        // 2. Criar a empresa no Firestore
        await db.collection('empresas').doc(companyId).set({
            nome: companyName.trim(),
            subnome: subname ? subname.trim() : companyName.trim(),
            codigo: companyCode,
            dono: emailClean,
            status: 'ativa',
            criadoEm: getTimestamp()
        });
        
        // 3. Criar o usuário administrador dentro da empresa
        await db.collection('empresas')
            .doc(companyId)
            .collection('usuarios')
            .doc(user.uid)
            .set({
                nome: nome.trim(),
                email: emailClean,
                perfil: 'administrador',
                ativo: true,
                criadoEm: getTimestamp()
            });
        
        // 4. Criar a estrutura inicial da empresa
        
        // 4.1 Colaboradores (já vem com um exemplo)
        await db.collection('empresas')
            .doc(companyId)
            .collection('colaboradores')
            .add({
                nome: 'Funcionário Exemplo',
                telefone: '',
                funcao: 'Enfermeiro(a)',
                cor: 0,
                ativo: true,
                criadoEm: getTimestamp()
            });
        
        // 4.2 Escalas (vazia no início)
        await db.collection('empresas')
            .doc(companyId)
            .collection('escalas')
            .doc('atual')
            .set({
                dados: {},
                atualizadoEm: getTimestamp()
            });
        
        // 4.3 Configurações do paciente
        await db.collection('empresas')
            .doc(companyId)
            .collection('configuracoes')
            .doc('paciente')
            .set({
                nome: '',
                quarto: '',
                obs: '',
                atualizadoEm: getTimestamp()
            });
        
        // 4.4 Aviso de boas-vindas
        await db.collection('empresas')
            .doc(companyId)
            .collection('avisos')
            .add({
                titulo: 'Bem-vindo ao PLANTONIX!',
                conteudo: 'Sistema configurado com sucesso.',
                data: getTimestamp(),
                autor: nome.trim()
            });
        
        return {
            user: user,
            companyId: companyId,
            companyCode: companyCode,
            isAdmin: true
        };
        
    } catch (error) {
        console.error('❌ Erro no cadastro Admin:', error);
        // Se falhou, tenta remover o usuário criado
        if (auth.currentUser) {
            try {
                await auth.currentUser.delete();
            } catch (e) {
                console.warn('⚠️ Não foi possível remover o usuário:', e);
            }
        }
        throw error;
    }
}

// ===== CADASTRO DO COLABORADOR =====
async function signupColaborator(email, password, nome, companyCode) {
    try {
        const emailClean = email.trim().toLowerCase();
        const companyCodeClean = companyCode.trim().toUpperCase();
        
        // 1. Validar se a empresa existe pelo código
        const empresasSnapshot = await db.collection('empresas')
            .where('codigo', '==', companyCodeClean)
            .get();
        
        if (empresasSnapshot.empty) {
            throw new Error('❌ Código de empresa inválido. Verifique com o administrador.');
        }
        
        const empresaDoc = empresasSnapshot.docs[0];
        const companyId = empresaDoc.id;
        
        // 2. Verificar se o e-mail já está vinculado a esta empresa
        const userCheck = await db.collection('empresas')
            .doc(companyId)
            .collection('usuarios')
            .where('email', '==', emailClean)
            .get();
        
        if (!userCheck.empty) {
            throw new Error('❌ Este e-mail já está vinculado a esta empresa.');
        }
        
        // 3. Criar usuário no Authentication
        const userCredential = await auth.createUserWithEmailAndPassword(emailClean, password);
        const user = userCredential.user;
        
        // 4. Criar o usuário colaborador dentro da empresa
        await db.collection('empresas')
            .doc(companyId)
            .collection('usuarios')
            .doc(user.uid)
            .set({
                nome: nome.trim(),
                email: emailClean,
                perfil: 'colaborador',
                ativo: true,
                criadoEm: getTimestamp()
            });
        
        // 5. Adicionar à lista de colaboradores da empresa
        await db.collection('empresas')
            .doc(companyId)
            .collection('colaboradores')
            .add({
                nome: nome.trim(),
                telefone: '',
                funcao: '',
                cor: Math.floor(Math.random() * 50), // cor aleatória
                uid: user.uid,
                email: emailClean,
                ativo: true,
                criadoEm: getTimestamp()
            });
        
        return {
            user: user,
            companyId: companyId,
            companyCode: companyCodeClean,
            isAdmin: false
        };
        
    } catch (error) {
        console.error('❌ Erro no cadastro Colaborador:', error);
        if (auth.currentUser) {
            try {
                await auth.currentUser.delete();
            } catch (e) {
                console.warn('⚠️ Não foi possível remover o usuário:', e);
            }
        }
        throw error;
    }
}

// ===== FAZER LOGOUT =====
async function logoutUser() {
    try {
        await auth.signOut();
        return true;
    } catch (error) {
        console.error('❌ Erro no logout:', error);
        throw error;
    }
}
// ===== RECUPERAR SENHA =====
async function resetPassword(email) {
    try {
        await auth.sendPasswordResetEmail(email.trim().toLowerCase());
        return true;
    } catch (error) {
        console.error('❌ Erro ao recuperar senha:', error);
        throw error;
    }
}

// ===== ALTERAR SENHA =====
async function changeUserPassword(currentPassword, newPassword) {
    try {
        const user = auth.currentUser;
        if (!user) throw new Error('Usuário não autenticado.');
        
        // Reautenticar com a senha atual (medida de segurança)
        const credential = firebase.auth.EmailAuthProvider.credential(
            user.email,
            currentPassword
        );
        await user.reauthenticateWithCredential(credential);
        
        // Atualizar para a nova senha
        await user.updatePassword(newPassword);
        
        return true;
        
    } catch (error) {
        console.error('❌ Erro ao alterar senha:', error);
        throw error;
    }
}
// ============================================
// LOGIN COM GOOGLE
// ============================================
async function loginWithGoogle() {
    try {
        // Criar o provider do Google
        const provider = new firebase.auth.GoogleAuthProvider();
        
        // Opcional: pedir para escolher a conta
        provider.setCustomParameters({
            prompt: 'select_account'
        });
        
        // Abrir a janela de login do Google
        const result = await auth.signInWithPopup(provider);
        const user = result.user;
        
        // Verificar se o usuário já existe no Firestore
        const resultUser = await findUserByEmail(user.email);
        
        if (resultUser) {
            // Usuário já existe - fazer login
            return {
                user: user,
                userData: resultUser.userData,
                companyId: resultUser.companyId,
                profile: resultUser.userData.perfil
            };
        } else {
            // Usuário novo - precisa escolher o perfil
            // Por enquanto, vamos criar como colaborador
            // O administrador deve criar a empresa primeiro
            throw new Error('Usuário não encontrado. Peça ao administrador para criar sua conta primeiro.');
        }
        
    } catch (error) {
        console.error('❌ Erro no login com Google:', error);
        
        if (error.code === 'auth/popup-closed-by-user') {
            throw new Error('❌ Login cancelado. Tente novamente.');
        } else if (error.code === 'auth/cancelled-popup-request') {
            throw new Error('❌ Outra janela de login já está aberta.');
        } else {
            throw error;
        }
    }
}

console.log('✅ Módulo de autenticação carregado!');