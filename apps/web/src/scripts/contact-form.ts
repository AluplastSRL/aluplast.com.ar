import { explainInquiryProblem, toInquiry } from '../lib/contact-form.ts';
import { newKey, postJson } from './send.ts';

/** Contact form. What the person writes is sent to the API and never kept in the browser. */
class ContactForm extends HTMLElement {
    /** The same until the message arrives: trying again does not duplicate it. */
    #key = newKey();
    #isSending = false;

    connectedCallback(): void {
        const form = this.#find<HTMLFormElement>('form');
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            void this.#send(form);
        });
        form.addEventListener('input', ({ target }) =>
            (target as HTMLElement).removeAttribute('aria-invalid')
        );
        this.#find('[data-again]').addEventListener('click', () => {
            this.#showForm(true);
            this.#find('[name="name"]').focus();
        });
        this.#find<HTMLButtonElement>('form button').disabled = false;
    }

    #find<TElement extends HTMLElement = HTMLElement>(selector: string): TElement {
        const element = this.querySelector<TElement>(selector);
        if (!element) throw new Error(`Missing ${selector}`);
        return element;
    }

    /** Shows the form, or the confirmation in its place. */
    #showForm(isVisible: boolean): void {
        this.#find('form').hidden = !isVisible;
        this.#find('[data-sent]').hidden = isVisible;
    }

    async #send(form: HTMLFormElement): Promise<void> {
        if (this.#isSending) return;
        const inquiry = toInquiry({ fields: new FormData(form) });
        const send = () =>
            postJson({
                url: this.dataset.endpoint ?? '',
                data: { ...inquiry, idempotencyKey: this.#key }
            });
        this.#isSending = true;
        this.ariaBusy = 'true';
        this.#find('[data-problem]').textContent = '';
        this.#find('[role="status"]').textContent = 'Enviando la consulta.';
        let { status, body } = await send();
        if (status === 409) {
            // An earlier attempt did arrive, with another text: this one is another inquiry.
            this.#key = newKey();
            ({ status, body } = await send());
        }
        this.#isSending = false;
        this.ariaBusy = null;
        this.#find('[role="status"]').textContent = '';
        if (status === 200) {
            this.#key = newKey();
            form.reset();
            this.#showForm(false);
            this.#find('[data-sent] h3').focus();
            return;
        }
        const problem = explainInquiryProblem({ status, body });
        const field = form.querySelector<HTMLElement>(`[name="${problem.field}"]`);
        const label = field?.closest('label')?.querySelector('span')?.textContent;
        this.#find('[data-problem]').textContent = label
            ? `${label}: revise este dato.`
            : problem.message;
        field?.setAttribute('aria-invalid', 'true');
        field?.focus();
    }
}

/** Registers the element once. */
export function defineContactForm(): void {
    if (!customElements.get('contact-form')) customElements.define('contact-form', ContactForm);
}
