"""Extrae coordenadas de la columna `emaps` del CSV de centros, sin llamar a
ninguna API de pago: la mayoría de filas ya traen un enlace de Google Maps con
las coordenadas en la propia URL."""
import re
import urllib.error
import urllib.request

_PATTERNS = [
    re.compile(r"[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)"),
    re.compile(r"@(-?\d+\.\d+),(-?\d+\.\d+),"),
    re.compile(r"!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)"),
]


def _match_coords(url: str) -> tuple[float, float] | None:
    for pattern in _PATTERNS:
        m = pattern.search(url)
        if m:
            return float(m.group(1)), float(m.group(2))
    return None


def _resolve_redirect(url: str) -> str:
    """Sigue una redirección HTTP (ej. maps.app.goo.gl) y devuelve la URL final.
    Es una petición HTTP normal, no una llamada a ninguna API de Google — gratis."""
    try:
        req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.geturl()
    except (urllib.error.URLError, TimeoutError, ValueError):
        return url


def extract_coords(emaps: str) -> tuple[float, float] | None:
    """None si no se han podido extraer coordenadas del enlace `emaps` (columna
    vacía, o un formato de URL no reconocido tras seguir la redirección)."""
    if not emaps or not emaps.strip():
        return None

    emaps = emaps.strip()
    coords = _match_coords(emaps)
    if coords:
        return coords

    if "goo.gl" in emaps or "maps.app" in emaps:
        final_url = _resolve_redirect(emaps)
        return _match_coords(final_url)

    return None
