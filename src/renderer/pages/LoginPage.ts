import type { LoginInputDto } from '../../shared/dto';
import type { ApiResult } from '../../shared/result';
import type { SessionDto } from '../../shared/dto';
import { clearElement, createElement, showAlert } from '../components/dom';

export interface LoginPageHandlers {
  readonly onLogin: (input: LoginInputDto) => Promise<ApiResult<SessionDto>>;
  readonly onSuccess: (session: SessionDto) => void;
}

export class LoginPage {
  private readonly root: HTMLElement;
  private readonly handlers: LoginPageHandlers;

  constructor(root: HTMLElement, handlers: LoginPageHandlers) {
    this.root = root;
    this.handlers = handlers;
  }

  render(): void {
    clearElement(this.root);

    const wrapper = createElement('main', 'container py-5');
    const row = createElement('div', 'row justify-content-center');
    const col = createElement('div', 'col-12 col-md-8 col-lg-5');

    const card = createElement('section', 'card shadow-sm border-0');
    card.setAttribute('aria-labelledby', 'login-title');

    const body = createElement('div', 'card-body p-4 p-md-5');

    const badge = createElement('p', 'text-primary fw-semibold mb-2', 'Sistema de Autoescola');
    const title = createElement('h1', 'h3 mb-2', 'Entrar no sistema');
    title.id = 'login-title';
    const subtitle = createElement(
      'p',
      'text-secondary mb-4',
      'Use seu e-mail e senha para acessar a área do seu perfil.',
    );

    const feedback = createElement('div', 'mb-3');
    feedback.id = 'login-feedback';
    feedback.setAttribute('aria-live', 'polite');

    const form = document.createElement('form');
    form.noValidate = true;
    form.className = 'vstack gap-3';

    const emailGroup = this.createField({
      id: 'email',
      label: 'E-mail',
      type: 'email',
      autocomplete: 'username',
      placeholder: 'nome@autoescola.local',
    });
    const passwordGroup = this.createField({
      id: 'password',
      label: 'Senha',
      type: 'password',
      autocomplete: 'current-password',
      placeholder: 'Digite sua senha',
    });

    const submit = createElement('button', 'btn btn-primary w-100', 'Entrar');
    submit.type = 'submit';
    submit.id = 'login-submit';

    const hint = createElement(
      'p',
      'small text-secondary mt-4 mb-0',
      'Acesso offline. Em caso de credenciais inválidas, a mensagem exibida vem do processo principal.',
    );

    form.append(emailGroup.wrapper, passwordGroup.wrapper, submit);
    body.append(badge, title, subtitle, feedback, form, hint);
    card.append(body);
    col.append(card);
    row.append(col);
    wrapper.append(row);
    this.root.append(wrapper);

    form.addEventListener('submit', (event) => {
      void this.handleSubmit(event, feedback, submit, emailGroup.input, passwordGroup.input);
    });
  }

  destroy(): void {
    clearElement(this.root);
  }

  private createField(config: {
    id: string;
    label: string;
    type: 'email' | 'password';
    autocomplete: AutoFill;
    placeholder: string;
  }): { wrapper: HTMLDivElement; input: HTMLInputElement } {
    const wrapper = createElement('div');
    const label = createElement('label', 'form-label', config.label);
    label.htmlFor = config.id;
    const input = document.createElement('input');
    input.id = config.id;
    input.name = config.id;
    input.type = config.type;
    input.className = 'form-control';
    input.autocomplete = config.autocomplete;
    input.placeholder = config.placeholder;
    input.required = true;
    input.maxLength = 255;
    wrapper.append(label, input);
    return { wrapper, input };
  }

  private async handleSubmit(
    event: SubmitEvent,
    feedback: HTMLElement,
    submit: HTMLButtonElement,
    emailInput: HTMLInputElement,
    passwordInput: HTMLInputElement,
  ): Promise<void> {
    event.preventDefault();
    clearElement(feedback);
    emailInput.classList.remove('is-invalid');
    passwordInput.classList.remove('is-invalid');

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email) {
      emailInput.classList.add('is-invalid');
      showAlert(feedback, 'Informe o e-mail para entrar.', 'warning');
      emailInput.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      emailInput.classList.add('is-invalid');
      showAlert(feedback, 'Informe um e-mail válido.', 'warning');
      emailInput.focus();
      return;
    }
    if (!password) {
      passwordInput.classList.add('is-invalid');
      showAlert(feedback, 'Informe a senha para entrar.', 'warning');
      passwordInput.focus();
      return;
    }

    submit.disabled = true;
    submit.textContent = 'Entrando...';

    try {
      const result = await this.handlers.onLogin({ email, password });
      if (result.ok) {
        this.handlers.onSuccess(result.data);
        return;
      }

      showAlert(feedback, result.error.message || 'Não foi possível entrar.', 'danger');
      passwordInput.focus();
    } catch {
      showAlert(feedback, 'Não foi possível conectar ao processo principal.', 'danger');
    } finally {
      submit.disabled = false;
      submit.textContent = 'Entrar';
    }
  }
}
