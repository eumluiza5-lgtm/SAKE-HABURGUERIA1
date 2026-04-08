// ============================================
// SCRIPT DO SITE SAKE - COM FIREBASE
// ============================================

import { db, collection, doc, getDocs, onSnapshot } from './firebase-config.js';

// Variáveis globais
let adicionaisDisponiveis = [];
let saboresRefrigerante = [];
let precosHamburgueres = [];
let bairrosEntrega = [];
let configLoja = {};

let carrinho = [];
let hamburguerAtual = null;
let precoBaseAtual = 0;
let taxaEntregaAtual = 0;
let tipoProdutoAtual = 'hamburguer';
let saborSelecionado = null;

// ============================================
// SINCRONIZAÇÃO COM FIREBASE (TEMPO REAL)
// ============================================
function iniciarSyncFirebase() {
    // 1. Escutar ADICIONAIS
    onSnapshot(collection(db, "adicionais"), (snapshot) => {
        adicionaisDisponiveis = [];
        snapshot.forEach(doc => {
            adicionaisDisponiveis.push({ id: doc.id, ...doc.data() });
        });
    });

    // 2. Escutar SABORES
    onSnapshot(collection(db, "sabores"), (snapshot) => {
        saboresRefrigerante = [];
        snapshot.forEach(doc => {
            saboresRefrigerante.push({ id: doc.id, ...doc.data() });
        });
    });

    // 3. Escutar HAMBURGUERES (atualiza preços em tempo real!)
    onSnapshot(collection(db, "hamburgueres"), (snapshot) => {
        precosHamburgueres = [];
        snapshot.forEach(doc => {
            precosHamburgueres.push({ id: doc.id, ...doc.data() });
        });
        atualizarPrecosNaPagina();
    });

    // 4. Escutar BAIRROS
    onSnapshot(collection(db, "bairros"), (snapshot) => {
        bairrosEntrega = [];
        snapshot.forEach(doc => {
            bairrosEntrega.push({ id: doc.id, ...doc.data() });
        });
        atualizarSelectBairros();
    });

    // 5. Escutar CONFIGURAÇÕES
    onSnapshot(doc(db, "config", "geral"), (docSnap) => {
        if (docSnap.exists()) {
            configLoja = docSnap.data();
            verificarHorario();
        }
    });
}

// ============================================
// ATUALIZAR PREÇOS NA PÁGINA (automático)
// ============================================
function atualizarPrecosNaPagina() {
    precosHamburgueres.forEach(hamburguer => {
        const cards = document.querySelectorAll('.card-hamburguer');
        cards.forEach(card => {
            const titulo = card.querySelector('h3');
            if (titulo && titulo.textContent.trim() === hamburguer.nome) {
                const precoElement = card.querySelector('.preco');
                if (precoElement) {
                    precoElement.textContent = `R$ ${Number(hamburguer.preco).toFixed(2)}`;
                }

                const botao = card.querySelector('.btn-pedido');
                if (botao) {
                    let tipo = 'hamburguer';
                    if (hamburguer.categoria === 'bebidas') tipo = 'refrigerante';
                    if (hamburguer.nome.includes('Batata')) tipo = 'batata';

                    botao.setAttribute('onclick', `abrirModal('${hamburguer.nome.replace(/'/g, "\\'")}', ${hamburguer.preco}, '${tipo}')`);
                }
            }
        });
    });
}

// ============================================
// ATUALIZAR SELECT DE BAIRROS
// ============================================
function atualizarSelectBairros() {
    const select = document.getElementById('selectBairro');
    if (!select) return;

    const valorAtual = select.value;
    select.innerHTML = '<option value="">-- Escolha o bairro --</option>';

    const bairrosOrdenados = [...bairrosEntrega].sort((a, b) => a.nome.localeCompare(b.nome));

    bairrosOrdenados.forEach(bairro => {
        const option = document.createElement('option');
        option.value = bairro.taxa;
        option.textContent = `${bairro.nome} - R$ ${Number(bairro.taxa).toFixed(2)}`;
        select.appendChild(option);
    });

    if (valorAtual) select.value = valorAtual;
}

// ============================================
// VERIFICAR HORÁRIO DE FUNCIONAMENTO
// ============================================
function verificarHorario() {
    const agora = new Date();
    const hora = agora.getHours();
    const minuto = agora.getMinutes();
    const horarioAtual = hora + (minuto / 60);

    const statusLoja = document.getElementById('statusLoja');
    const texto = statusLoja.querySelector('.texto');

    if (!configLoja.horarioAbertura) {
        configLoja = { horarioAbertura: "18:00", horarioFechamento: "23:00" };
    }

    const [horaAbertura, minutoAbertura] = configLoja.horarioAbertura.split(':').map(Number);
    const [horaFechamento, minutoFechamento] = configLoja.horarioFechamento.split(':').map(Number);

    const abertura = horaAbertura + (minutoAbertura / 60);
    const fechamento = horaFechamento + (minutoFechamento / 60);

    if (horarioAtual >= abertura && horarioAtual < fechamento) {
        statusLoja.className = 'status-loja aberto';
        texto.textContent = 'ABERTO AGORA - Faça seu pedido!';
    } else {
        statusLoja.className = 'status-loja fechado';
        texto.textContent = `FECHADO - Abre às ${configLoja.horarioAbertura}`;
    }
}

// ============================================
// MODAL E CARRINHO
// ============================================
function abrirModal(nome, preco, tipo = 'hamburguer') {
    hamburguerAtual = nome;
    precoBaseAtual = preco;
    tipoProdutoAtual = tipo;
    saborSelecionado = null;

    document.getElementById('nomeHamburguer').textContent = tipo === 'refrigerante' ? `Escolher Sabor - ${nome}` : `Personalizar ${nome}`;
    document.getElementById('precoTotal').textContent = `R$ ${Number(preco).toFixed(2)}`;
    document.getElementById('observacoes').value = '';

    const secaoSabores = document.getElementById('secaoSabores');
    const secaoAdicionais = document.getElementById('secaoAdicionais');

    if (tipo === 'refrigerante') {
        secaoSabores.style.display = 'block';
        secaoAdicionais.style.display = 'none';

        const listaSabores = document.getElementById('listaSabores');
        listaSabores.innerHTML = '';

        saboresRefrigerante.forEach(sabor => {
            const item = document.createElement('div');
            item.className = 'item-sabor';
            const precoExtra = sabor.preco > 0 ? ` (+ R$ ${Number(sabor.preco).toFixed(2)})` : '';
            item.innerHTML = `
                <label>
                    <input type="radio" name="sabor" value="${sabor.id}" data-preco="${sabor.preco || 0}" onchange="selecionarSabor('${sabor.nome}', ${sabor.preco || 0})">
                    <span>${sabor.nome}${precoExtra}</span>
                </label>
            `;
            listaSabores.appendChild(item);
        });
    } else {
        secaoSabores.style.display = 'none';
        secaoAdicionais.style.display = 'block';

        const lista = document.getElementById('listaAdicionais');
        lista.innerHTML = '';

        adicionaisDisponiveis.forEach(adicional => {
            const item = document.createElement('div');
            item.className = 'item-adicional';
            item.innerHTML = `
                <label>
                    <input type="checkbox" value="${adicional.id}" data-preco="${adicional.preco}" onchange="atualizarTotal()">
                    <span>${adicional.nome}</span>
                </label>
                <span class="preco-adicional">+ R$ ${Number(adicional.preco).toFixed(2)}</span>
            `;
            lista.appendChild(item);
        });
    }

    document.getElementById('modalPersonalizar').classList.add('ativo');
}

function selecionarSabor(nomeSabor, precoExtra = 0) {
    saborSelecionado = nomeSabor;
    let total = precoBaseAtual + Number(precoExtra);
    document.getElementById('precoTotal').textContent = `R$ ${total.toFixed(2)}`;
}

function adicionarDireto(nome, preco) {
    const item = {
        id: Date.now(),
        hamburguer: nome,
        precoBase: preco,
        precoTotal: preco,
        observacoes: '',
        tipo: 'simples'
    };

    carrinho.push(item);
    atualizarCarrinho();
    abrirCarrinho();
}

function fecharModal() {
    document.getElementById('modalPersonalizar').classList.remove('ativo');
    saborSelecionado = null;
}

function atualizarTotal() {
    let total = precoBaseAtual;
    const checkboxes = document.querySelectorAll('#listaAdicionais input[type="checkbox"]:checked');

    checkboxes.forEach(checkbox => {
        total += parseFloat(checkbox.dataset.preco);
    });

    document.getElementById('precoTotal').textContent = `R$ ${total.toFixed(2)}`;
}

function adicionarAoCarrinho() {
    if (tipoProdutoAtual === 'refrigerante' && !saborSelecionado) {
        alert('Por favor, selecione um sabor!');
        return;
    }

    const checkboxes = document.querySelectorAll('#listaAdicionais input[type="checkbox"]:checked');
    const adicionaisSelecionados = [];
    let precoAdicionais = 0;

    checkboxes.forEach(checkbox => {
        const adicional = adicionaisDisponiveis.find(a => a.id == checkbox.value);
        if (adicional) {
            adicionaisSelecionados.push(adicional);
            precoAdicionais += Number(adicional.preco);
        }
    });

    let nomeFinal = hamburguerAtual;
    if (tipoProdutoAtual === 'refrigerante' && saborSelecionado) {
        nomeFinal = `${hamburguerAtual} - ${saborSelecionado}`;
    }

    const item = {
        id: Date.now(),
        hamburguer: nomeFinal,
        precoBase: precoBaseAtual,
        adicionais: adicionaisSelecionados,
        precoTotal: precoBaseAtual + precoAdicionais,
        observacoes: document.getElementById('observacoes').value,
        tipo: tipoProdutoAtual,
        sabor: saborSelecionado
    };

    carrinho.push(item);
    atualizarCarrinho();
    fecharModal();
    abrirCarrinho();
}

function atualizarCarrinho() {
    const container = document.getElementById('itensCarrinho');
    container.innerHTML = '';
    let subtotal = 0;

    carrinho.forEach(item => {
        subtotal += item.precoTotal;

        const div = document.createElement('div');
        div.className = 'item-carrinho';

        let adicionaisTexto = '';
        if (item.adicionais && item.adicionais.length > 0) {
            adicionaisTexto = `<div class="adicionais-item">+ ${item.adicionais.map(a => a.nome).join(', ')}</div>`;
        }

        let saborTexto = '';
        if (item.sabor) {
            saborTexto = `<div class="sabor-item" style="color: #ff6b00; font-size: 13px; margin-bottom: 5px;"><i class="fas fa-wine-bottle"></i> Sabor: ${item.sabor}</div>`;
        }

        let observacoesTexto = '';
        if (item.observacoes) {
            observacoesTexto = `<div style="font-size: 12px; color: #999; margin-top: 5px;">Obs: ${item.observacoes}</div>`;
        }

        div.innerHTML = `
            <h4>${item.hamburguer}</h4>
            ${saborTexto}
            ${adicionaisTexto}
            ${observacoesTexto}
            <div class="preco-item">R$ ${Number(item.precoTotal).toFixed(2)}</div>
            <button onclick="removerItem(${item.id})" class="btn-remover-item">
                <i class="fas fa-trash"></i> Remover
            </button>
        `;

        container.appendChild(div);
    });

    document.getElementById('subtotalCarrinho').textContent = `R$ ${subtotal.toFixed(2)}`;
    document.getElementById('contadorCarrinho').textContent = carrinho.length;

    atualizarTotalComTaxa();
}

function removerItem(id) {
    carrinho = carrinho.filter(item => item.id !== id);
    atualizarCarrinho();
}

function abrirCarrinho() {
    document.getElementById('carrinho').classList.add('ativo');
}

function fecharCarrinho() {
    document.getElementById('carrinho').classList.remove('ativo');
}

function toggleTaxaEntrega() {
    const tipo = document.getElementById('tipoEntrega').value;
    const taxaContainer = document.getElementById('taxaEntregaContainer');
    const retiradaInfo = document.getElementById('retiradaInfo');
    const endereco = document.getElementById('enderecoCliente');

    if (tipo === 'entrega') {
        taxaContainer.style.display = 'block';
        retiradaInfo.style.display = 'none';
        endereco.required = true;
    } else {
        taxaContainer.style.display = 'none';
        retiradaInfo.style.display = 'block';
        endereco.required = false;
        taxaEntregaAtual = 0;
        document.getElementById('selectBairro').value = '';
        document.getElementById('valorTaxa').textContent = 'R$ 0,00';
    }

    atualizarTotalComTaxa();
}

function calcularTaxaEntrega() {
    const select = document.getElementById('selectBairro');
    const valor = parseFloat(select.value) || 0;

    taxaEntregaAtual = valor;
    document.getElementById('valorTaxa').textContent = `R$ ${valor.toFixed(2)}`;

    atualizarTotalComTaxa();
}

function atualizarTotalComTaxa() {
    let subtotal = 0;
    carrinho.forEach(item => subtotal += item.precoTotal);

    const total = subtotal + taxaEntregaAtual;
    document.getElementById('totalComTaxa').textContent = `R$ ${total.toFixed(2)}`;
}

function finalizarPedido() {
    if (carrinho.length === 0) {
        alert('Seu carrinho está vazio!');
        return;
    }

    const nome = document.getElementById('nomeCliente').value;
    const telefone = document.getElementById('telefoneCliente').value;
    const tipoEntrega = document.getElementById('tipoEntrega').value;
    const endereco = document.getElementById('enderecoCliente').value;

    if (!nome || !telefone) {
        alert('Por favor, preencha seu nome e telefone!');
        return;
    }

    if (tipoEntrega === 'entrega') {
        if (!endereco) {
            alert('Por favor, informe o endereço de entrega!');
            return;
        }
        if (taxaEntregaAtual === 0) {
            alert('Por favor, selecione seu bairro!');
            return;
        }
    }

    let bairroEntrega = '';
    if (tipoEntrega === 'entrega') {
        const select = document.getElementById('selectBairro');
        bairroEntrega = select.options[select.selectedIndex].text.split(' - ')[0];
    }

    const agora = new Date();
    const dataHora = agora.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });

    // Montar mensagem WhatsApp
    let mensagem = `╔════════════════════════════════════╗\n`;
    mensagem += `║      🍔 SAKE HAMBURGUERIA 🍔       ║\n`;
    mensagem += `╚════════════════════════════════════╝\n\n`;
    mensagem += `📋 *DADOS DO CLIENTE*\n`;
    mensagem += `━━━━━━━━━━━━━━━━━━━━━━\n`;
    mensagem += `👤 Nome: ${nome}\n`;
    mensagem += `📞 Telefone: ${telefone}\n`;
    mensagem += `🕐 Pedido: ${dataHora}\n\n`;
    mensagem += `🚚 *FORMA DE ENTREGA*\n`;
    mensagem += `━━━━━━━━━━━━━━━━━━━━━━\n`;

    if (tipoEntrega === 'entrega') {
        mensagem += `📦 Tipo: Delivery\n`;
        mensagem += `📍 Endereço: ${endereco}\n`;
        mensagem += `🏠 Bairro: ${bairroEntrega}\n`;
        mensagem += `💰 Taxa: R$ ${taxaEntregaAtual.toFixed(2)}\n\n`;
    } else {
        mensagem += `🏪 Tipo: Retirada no Local\n`;
        mensagem += `📍 Local: R. Alberoni Lemos, 282 - Acarape\n`;
        mensagem += `💰 Taxa: GRÁTIS\n\n`;
    }

    mensagem += `🛒 *ITENS DO PEDIDO*\n`;
    mensagem += `━━━━━━━━━━━━━━━━━━━━━━\n`;

    let subtotal = 0;
    carrinho.forEach((item, index) => {
        mensagem += `\n${index + 1}️⃣ *${item.hamburguer}*\n`;
        if (item.adicionais && item.adicionais.length > 0) {
            mensagem += `   ➕ Adicionais: ${item.adicionais.map(a => a.nome).join(', ')}\n`;
        }
        if (item.observacoes) {
            mensagem += `   📝 Obs: ${item.observacoes}\n`;
        }
        mensagem += `   💵 Valor: R$ ${Number(item.precoTotal).toFixed(2)}\n`;
        subtotal += item.precoTotal;
    });

    mensagem += `\n💰 *RESUMO DO PEDIDO*\n`;
    mensagem += `━━━━━━━━━━━━━━━━━━━━━━\n`;
    mensagem += `📊 Subtotal:     R$ ${subtotal.toFixed(2)}\n`;
    if (tipoEntrega === 'entrega') {
        mensagem += `🚚 Taxa entrega: R$ ${taxaEntregaAtual.toFixed(2)}\n`;
    }
    const totalFinal = subtotal + taxaEntregaAtual;
    mensagem += `━━━━━━━━━━━━━━━━━━━━━━\n`;
    mensagem += `💵 *TOTAL:*      R$ ${totalFinal.toFixed(2)}\n`;
    mensagem += `━━━━━━━━━━━━━━━━━━━━━━\n\n`;
    mensagem += `🙏 *OBRIGADO PELA PREFERÊNCIA!*\n`;

    const numeroWhatsApp = configLoja.whatsapp || '5586998233667';

    window.open(`https://wa.me/${numeroWhatsApp}?text=${encodeURIComponent(mensagem)}`, '_blank');

    // Limpar carrinho
    carrinho = [];
    atualizarCarrinho();
    fecharCarrinho();
    document.getElementById('nomeCliente').value = '';
    document.getElementById('telefoneCliente').value = '';
    document.getElementById('enderecoCliente').value = '';
    document.getElementById('selectBairro').value = '';
    document.getElementById('tipoEntrega').value = 'retirada';
    toggleTaxaEntrega();
}

// ============================================
// INICIALIZAR
// ============================================
window.onload = function () {
    iniciarSyncFirebase();
    verificarHorario();
    setInterval(verificarHorario, 60000);
    toggleTaxaEntrega();
};

// Fechar modal ao clicar fora
document.getElementById('modalPersonalizar').addEventListener('click', function (e) {
    if (e.target === this) {
        fecharModal();
    }
});

// ============================================
// TORNAR FUNÇÕES GLOBAIS (ESSENCIAL!)
// ============================================
window.abrirModal = abrirModal;
window.fecharModal = fecharModal;
window.selecionarSabor = selecionarSabor;
window.atualizarTotal = atualizarTotal;
window.adicionarAoCarrinho = adicionarAoCarrinho;
window.adicionarDireto = adicionarDireto;
window.abrirCarrinho = abrirCarrinho;
window.fecharCarrinho = fecharCarrinho;
window.removerItem = removerItem;
window.toggleTaxaEntrega = toggleTaxaEntrega;
window.calcularTaxaEntrega = calcularTaxaEntrega;
window.finalizarPedido = finalizarPedido;