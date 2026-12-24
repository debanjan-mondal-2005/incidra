import { useEffect, useState } from "react";
import { animate } from "motion/react";

const AnimatedNumber = ({ value = 0 }) => {
  const numericTarget = Number(value) || 0;
  const [displayValue, setDisplayValue] = useState(numericTarget);

  useEffect(() => {
    const controls = animate(0, numericTarget, {
      duration: 0.55,
      ease: "easeOut",
      onUpdate: (latest) => setDisplayValue(Math.round(latest))
    });

    return () => controls.stop();
  }, [numericTarget]);

  return <span>{displayValue.toLocaleString()}</span>;
};

export default AnimatedNumber;
