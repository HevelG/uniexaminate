import React from 'react';
import { Link } from 'react-router-dom';

const GenericButton = ({
    label,
    onClick,
    to,
    variant = 'primary',
    fullWidth = false,
    className = '',
    ...props
}) => {
    const classes = ['button'];
    if (variant === 'ghost') classes.push('button--ghost');
    if (fullWidth || variant === 'full') classes.push('button--full');
    if (className) classes.push(className);

    const combinedClasses = classes.join(' ').trim();

    if (to) {
        return (
            <Link to={to} className={combinedClasses} {...props}>
                {label}
            </Link>
        );
    }

    return (
        <button type="button" className={combinedClasses} onClick={onClick} {...props}>
            {label}
        </button>
    );
};

export default GenericButton;
