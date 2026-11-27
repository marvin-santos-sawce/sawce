'use strict';

const CHATBOT_WHATSAPP = '5551997421676';
const CHATBOT_BOT_ICON = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 3.5v2" />
    <circle cx="12" cy="2.5" r="1" fill="currentColor" stroke="none" />
    <rect x="4.5" y="6" width="15" height="13" rx="4" />
    <path d="M4.5 11H2.8v3h1.7m15-3h1.7v3h-1.7" />
    <circle cx="9" cy="12" r="1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="12" r="1" fill="currentColor" stroke="none" />
    <path d="M9 16h6" />
  </svg>`;
const CHATBOT_CLOSE_ICON = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false">
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>`;
const FLOATING_POSITIONS_KEY = 'sawce-floating-positions';

const chatbotQuestions = [
  {
    question: 'Por que os preços são tão abaixo da média?',
    answer: 'Nossos preços são competitivos porque importamos diretamente da fábrica, reduzindo intermediários e negociando grandes volumes com nossos fornecedores.'
  },
  {
    question: 'Os produtos são originais?',
    answer: 'Trabalhamos com produtos classificados como Mirror 1:1, produzidos com materiais e acabamento premium, sem distribuição oficial das marcas.'
  },
  {
    question: 'Qual a garantia de entrega?',
    answer: 'Todos os pedidos têm rastreamento. Caso o produto não chegue, entre em contato conosco para avaliarmos o reenvio ou a devolução do valor.'
  },
  {
    question: 'Qual o prazo médio?',
    answer: 'O prazo médio é de 20 a 25 dias úteis após a confirmação do pagamento, dependendo da localização e da transportadora.'
  },
  {
    question: 'Como saber o tamanho certo?',
    answer: 'Confira a descrição do produto e a tabela de conversão. Se ainda estiver em dúvida, envie sua altura e peso pelo WhatsApp para receber uma recomendação.'
  },
  {
    question: 'Como funcionam as taxas?',
    answer: 'O valor exibido no site já inclui frete grátis. As formas de pagamento disponíveis são cartão, débito, PIX e boleto.'
  },
  {
    question: 'Vocês entregam no meu estado?',
    answer: 'Sim. A entrega é feita para todo o Brasil.'
  }
];

function createChatbotButton(label, className, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

function makeFloatingControlDraggable(element, name, positions) {
  const isValidPosition = position =>
    Number.isFinite(position?.x) && position.x >= 0 && position.x <= 1 &&
    Number.isFinite(position?.y) && position.y >= 0 && position.y <= 1;

  const setPosition = position => {
    const bounds = element.getBoundingClientRect();
    const maxLeft = Math.max(0, window.innerWidth - bounds.width);
    const maxTop = Math.max(0, window.innerHeight - bounds.height);
    element.style.left = `${Math.round(position.x * maxLeft)}px`;
    element.style.top = `${Math.round(position.y * maxTop)}px`;
    element.style.right = 'auto';
    element.style.bottom = 'auto';
  };

  if (isValidPosition(positions[name])) {
    setPosition(positions[name]);
  }

  let drag = null;
  let suppressClick = false;
  let suppressClickTimer;

  element.addEventListener('pointerdown', event => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    suppressClick = false;
    clearTimeout(suppressClickTimer);

    const bounds = element.getBoundingClientRect();
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      left: bounds.left,
      top: bounds.top,
      moved: false,
    };
    element.classList.add('is-dragging');
    element.setPointerCapture(event.pointerId);
  });

  element.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointerId) return;

    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(deltaX, deltaY) < 5) return;

    drag.moved = true;
    const bounds = element.getBoundingClientRect();
    const maxLeft = Math.max(0, window.innerWidth - bounds.width);
    const maxTop = Math.max(0, window.innerHeight - bounds.height);
    const left = Math.min(maxLeft, Math.max(0, drag.left + deltaX));
    const top = Math.min(maxTop, Math.max(0, drag.top + deltaY));
    element.style.left = `${left}px`;
    element.style.top = `${top}px`;
    element.style.right = 'auto';
    element.style.bottom = 'auto';
    event.preventDefault();
  });

  const finishDrag = event => {
    if (!drag || event.pointerId !== drag.pointerId) return;

    if (drag.moved) {
      const bounds = element.getBoundingClientRect();
      const maxLeft = Math.max(0, window.innerWidth - bounds.width);
      const maxTop = Math.max(0, window.innerHeight - bounds.height);
      positions[name] = {
        x: maxLeft ? bounds.left / maxLeft : 0,
        y: maxTop ? bounds.top / maxTop : 0,
      };
      try {
        localStorage.setItem(FLOATING_POSITIONS_KEY, JSON.stringify(positions));
      } catch (error) {
        console.error('Não foi possível salvar a posição dos controles flutuantes:', error);
      }

      suppressClick = true;
      clearTimeout(suppressClickTimer);
      suppressClickTimer = window.setTimeout(() => {
        suppressClick = false;
      }, 500);
    }

    drag = null;
    element.classList.remove('is-dragging');
  };

  element.addEventListener('pointerup', finishDrag);
  element.addEventListener('pointercancel', finishDrag);
  element.addEventListener('click', event => {
    if (!suppressClick) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    suppressClick = false;
    clearTimeout(suppressClickTimer);
  }, true);

  return () => {
    if (!drag && isValidPosition(positions[name])) setPosition(positions[name]);
  };
}

function initChatbot() {
  if (document.getElementById('chatbot-widget')) return;

  const container = document.createElement('div');
  container.id = 'chatbot-widget';
  container.innerHTML = `
    <section class="chatbot-window" id="chatbot-window" aria-label="Atendimento SawceBot" aria-hidden="true">
      <header class="chatbot-header">
        <div class="chatbot-brand">
          <span class="chatbot-avatar">${CHATBOT_BOT_ICON}</span>
          <span class="chatbot-brand-copy">
            <span class="chatbot-header-title">SawceBot</span>
            <span class="chatbot-header-subtitle">Assistente virtual</span>
          </span>
        </div>
        <span class="chatbot-status"><span class="chatbot-status-dot"></span>Online</span>
        <button type="button" class="chatbot-close" id="chatbot-close" aria-label="Fechar chat">${CHATBOT_CLOSE_ICON}</button>
      </header>
      <div class="chatbot-messages" id="chatbot-messages" aria-live="polite"></div>
    </section>
    <button type="button" class="whatsapp-float" aria-label="Fale conosco pelo WhatsApp" title="Arraste para mover">
      <i class="fa-brands fa-whatsapp" aria-hidden="true"></i>
    </button>
    <button type="button" class="chatbot-btn" id="chatbot-btn" aria-label="Abrir chat de dúvidas" aria-controls="chatbot-window" aria-expanded="false" title="Arraste para mover">
      ${CHATBOT_BOT_ICON}
    </button>
  `;
  document.body.appendChild(container);

  const button = container.querySelector('#chatbot-btn');
  const windowElement = container.querySelector('#chatbot-window');
  const closeButton = container.querySelector('#chatbot-close');
  const messages = container.querySelector('#chatbot-messages');
  const whatsappButton = container.querySelector('.whatsapp-float');
  let floatingPositions = {};
  try {
    const savedPositions = localStorage.getItem(FLOATING_POSITIONS_KEY);
    const parsedPositions = savedPositions ? JSON.parse(savedPositions) : {};
    floatingPositions = parsedPositions && typeof parsedPositions === 'object' && !Array.isArray(parsedPositions)
      ? parsedPositions
      : {};
  } catch (error) {
    console.error('Não foi possível carregar a posição dos controles flutuantes:', error);
  }
  const repositionControls = [
    makeFloatingControlDraggable(whatsappButton, 'whatsapp', floatingPositions),
    makeFloatingControlDraggable(button, 'chatbot', floatingPositions),
  ];

  window.addEventListener('resize', () => {
    repositionControls.forEach(reposition => reposition());
  });

  whatsappButton.addEventListener('click', () => {
    window.open(`https://wa.me/${CHATBOT_WHATSAPP}`, '_blank', 'noopener,noreferrer');
  });

  const appendMessage = (text, type = 'bot') => {
    const message = document.createElement('div');
    message.className = `chat-bubble ${type}`;
    message.textContent = text;
    messages.appendChild(message);
    messages.scrollTop = messages.scrollHeight;
    return message;
  };

  const showOptions = () => {
    const options = document.createElement('div');
    options.className = 'chat-options-container';

    chatbotQuestions.forEach(item => {
      const option = createChatbotButton(item.question, 'chat-option', () => {
        options.remove();
        appendMessage(item.question, 'user');
        const typing = appendMessage('Digitando...');

        window.setTimeout(() => {
          typing.remove();
          appendMessage(item.answer);
          askFeedback();
        }, 700);
      });
      options.appendChild(option);
    });

    messages.appendChild(options);
    messages.scrollTop = messages.scrollHeight;
  };

  const askFeedback = () => {
    appendMessage('Sua dúvida foi sanada?');
    const feedback = document.createElement('div');
    feedback.className = 'chat-feedback';

    const yes = createChatbotButton('Sim', 'chat-option chat-option--short', () => {
      feedback.remove();
      appendMessage('Sim', 'user');
      appendMessage('Que ótimo! Se precisar de algo mais, é só escolher:');
      showOptions();
    });

    const no = createChatbotButton('Não', 'chat-option chat-option--short', () => {
      feedback.remove();
      appendMessage('Não', 'user');
      appendMessage('Vou redirecionar você para um de nossos atendentes no WhatsApp.');
      window.setTimeout(() => {
        window.open(`https://wa.me/${CHATBOT_WHATSAPP}?text=${encodeURIComponent('Olá, ainda tenho dúvidas.')}`, '_blank', 'noopener,noreferrer');
      }, 700);
    });

    feedback.append(yes, no);
    messages.appendChild(feedback);
    messages.scrollTop = messages.scrollHeight;
  };

  appendMessage('Olá! Sou seu assistente virtual. No que posso ajudar?');
  showOptions();

  const toggle = () => {
    const isOpen = windowElement.classList.toggle('active');
    windowElement.setAttribute('aria-hidden', String(!isOpen));
    button.setAttribute('aria-expanded', String(isOpen));
    button.setAttribute('aria-label', isOpen ? 'Fechar chat de dúvidas' : 'Abrir chat de dúvidas');
    button.innerHTML = isOpen ? CHATBOT_CLOSE_ICON : CHATBOT_BOT_ICON;
  };

  button.addEventListener('click', toggle);
  closeButton.addEventListener('click', toggle);
}

document.addEventListener('DOMContentLoaded', initChatbot);
