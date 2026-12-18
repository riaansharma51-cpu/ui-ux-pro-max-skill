import React from "react";
import StarBorder from "./react-bits/StarBorder";

// One warm highlight for primary actions. Quiet at rest; no global pointer listener.
export default function ActionButton(props) {
  return (
    <StarBorder
      hover="reveal"
      color="#fff3c9"
      trailColor="#ee99b9"
      backgroundColor="#50374c"
      borderColor="#ba95a9"
      radius={12}
      duration={3}
      trailLength={0.22}
      thickness={1.6}
      {...props}
    />
  );
}
