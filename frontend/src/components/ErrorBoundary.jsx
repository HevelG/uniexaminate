import React from 'react';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error('ErrorBoundary capturó un error:', error, errorInfo);
        this.setState({ error, errorInfo });
    }

    handleReload = () => {
        window.location.reload();
    };

    handleGoHome = () => {
        this.setState({ hasError: false, error: null, errorInfo: null });
        window.location.assign('/');
    };

    render() {
        if (this.state.hasError) {
            const isDev = import.meta.env.DEV;
            return (
                <div className="error-boundary-fallback" role="alert">
                    <div className="error-boundary-card">
                        <span className="error-boundary-badge">Error inesperado</span>
                        <h2>Ocurrió un problema al cargar esta sección</h2>
                        <p>
                            Algo falló al mostrar el contenido. Puedes recargar la página o volver al
                            inicio para continuar navegando en UniEXAMínate.
                        </p>
                        <div className="error-boundary-actions">
                            <button type="button" className="button" onClick={this.handleReload}>
                                Recargar
                            </button>
                            <button
                                type="button"
                                className="button button--ghost"
                                onClick={this.handleGoHome}
                            >
                                Ir al inicio
                            </button>
                        </div>
                        {isDev && (this.state.error || this.state.errorInfo) && (
                            <details className="error-boundary-details">
                                <summary>Detalles técnicos (solo desarrollo)</summary>
                                <pre>
                                    {this.state.error ? this.state.error.toString() : ''}
                                    {this.state.errorInfo?.componentStack || ''}
                                </pre>
                            </details>
                        )}
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
