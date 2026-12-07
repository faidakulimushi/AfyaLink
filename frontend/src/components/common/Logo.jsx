import React from 'react';
import kisimoniLogo from '../../assets/kisimoni.png';

const Logo = ({ className, alt = 'AfyaLink', ...rest }) => {
  return (
    <img
      src={kisimoniLogo}
      alt={alt}
      className={className}
      {...rest}
    />
  );
};

export default Logo;
