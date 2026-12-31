import logoUrl from '../../assets/logo.png';

/** Logo of the panel. Provisional until the client sends the original. */
export function Logo() {
    return (
        <img
            src={logoUrl}
            alt="Aluplast"
            width={550}
            height={128}
            className="h-auto w-40 shrink-0"
        />
    );
}
