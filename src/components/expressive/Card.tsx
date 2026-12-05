import React from "react";

export type CardVariant = "elevated" | "filled" | "outlined" | "expressive";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  interactive?: boolean;
  children: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({
  variant = "elevated",
  interactive = false,
  className = "",
  children,
  ...rest
}) => {
  return (
    <div
      className={`md-card md-card--${variant} ${interactive ? "md-card--interactive" : ""} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};

export const CardBody: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = "",
  children,
  ...rest
}) => (
  <div className={`md-card__body ${className}`} {...rest}>
    {children}
  </div>
);
