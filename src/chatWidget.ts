interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export function initChatWidget(): void {
  const fab = document.getElementById('chat-fab') as HTMLButtonElement | null;
  const panel = document.getElementById('mapre-chat-panel') as HTMLElement | null;
  const closeBtn = document.getElementById('chat-close') as HTMLButtonElement | null;
  const log = document.getElementById('chat-log') as HTMLElement | null;
  const suggestionsWrap = document.getElementById('chat-suggestions') as HTMLElement | null;
  const chatForm = document.getElementById('chat-form') as HTMLFormElement | null;
  const chatInput = document.getElementById('chat-input') as HTMLInputElement | null;
  const chatSend = document.getElementById('chat-send') as HTMLButtonElement | null;

  if (!fab || !panel || !closeBtn || !log || !suggestionsWrap || !chatForm || !chatInput || !chatSend) {
    return;
  }

  const history: ChatMessage[] = [];
  let isSending = false;

  const setOpen = (open: boolean) => {
    panel.hidden = !open;
    fab.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      chatInput.focus();
    } else {
      fab.focus();
    }
  };

  const appendMessage = (role: 'user' | 'model', text: string) => {
    const bubble = document.createElement('div');
    bubble.className = `chat-msg ${role === 'user' ? 'is-user' : 'is-bot'}`;
    bubble.textContent = text;
    log.append(bubble);
    log.scrollTop = log.scrollHeight;
  };

  const renderSuggestions = (items: string[]) => {
    suggestionsWrap.replaceChildren();
    for (const label of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chat-chip';
      btn.textContent = label;
      btn.addEventListener('click', () => {
        if (label === 'Ir al formulario') {
          setOpen(false);
          document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' });
          return;
        }
        if (label === 'Ir a Proyectos') {
          setOpen(false);
          document.getElementById('proyectos')?.scrollIntoView({ behavior: 'smooth' });
          return;
        }
        void sendMessage(label);
      });
      suggestionsWrap.append(btn);
    }
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;

    isSending = true;
    chatSend.disabled = true;
    appendMessage('user', trimmed);
    history.push({ role: 'user', text: trimmed });
    chatInput.value = '';

    const typing = document.createElement('div');
    typing.className = 'chat-msg is-bot is-typing';
    typing.textContent = 'Escribiendo...';
    log.append(typing);
    log.scrollTop = log.scrollHeight;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, history: history.slice(-6) }),
      });
      const data = await res.json();
      typing.remove();

      const reply = typeof data.reply === 'string' ? data.reply : 'Podés escribirme desde el formulario de contacto.';
      appendMessage('model', reply);
      history.push({ role: 'model', text: reply });

      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        renderSuggestions(data.suggestions);
      }
    } catch {
      typing.remove();
      appendMessage('model', 'No pude conectar en este momento. Podés usar el formulario de contacto abajo.');
    } finally {
      isSending = false;
      chatSend.disabled = false;
      chatInput.focus();
    }
  };

  // Initial welcome message + quick chips
  appendMessage(
    'model',
    '¡Hola! Soy el asistente de Mapre. ¿Querés consultar sobre servicios, proyectos reales o pedir presupuesto?'
  );
  renderSuggestions(['¿Qué servicios ofrecés?', 'Ver proyectos reales', 'Consultar presupuesto']);

  fab.addEventListener('click', () => setOpen(Boolean(panel.hidden)));
  closeBtn.addEventListener('click', () => setOpen(false));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) {
      setOpen(false);
    }
  });

  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      void sendMessage(chatInput.value);
    }
  });

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    void sendMessage(chatInput.value);
  });
}
