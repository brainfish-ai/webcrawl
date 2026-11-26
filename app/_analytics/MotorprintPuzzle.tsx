"use client";

import { useState, useEffect, useRef } from "react";
import posthog from "posthog-js";
import "./motorprint-puzzle.css";

interface PuzzleOption {
  id: string;
  emoji: string;
  label: string;
  isCorrect: boolean;
}

const PUZZLES: PuzzleOption[][] = [
  [
    { id: "butterfly", emoji: "🦋", label: "butterfly", isCorrect: false },
    { id: "ant", emoji: "🐜", label: "ant", isCorrect: false },
    { id: "crawler", emoji: "🤖", label: "web crawler", isCorrect: true },
    { id: "bee", emoji: "🐝", label: "bee", isCorrect: false },
  ],
  [
    { id: "cat", emoji: "🐱", label: "cat", isCorrect: false },
    { id: "dog", emoji: "🐶", label: "dog", isCorrect: false },
    { id: "bot", emoji: "🤖", label: "bot", isCorrect: true },
    { id: "bird", emoji: "🦜", label: "bird", isCorrect: false },
  ],
  [
    { id: "apple", emoji: "🍎", label: "apple", isCorrect: false },
    { id: "banana", emoji: "🍌", label: "banana", isCorrect: false },
    { id: "robot", emoji: "🤖", label: "robot", isCorrect: true },
    { id: "orange", emoji: "🍊", label: "orange", isCorrect: false },
  ],
];

interface MotorprintPuzzleProps {
  onSolved: () => void;
  onFailed?: () => void;
}

export default function MotorprintPuzzle({ onSolved, onFailed }: MotorprintPuzzleProps) {
  const [puzzleIndex, setPuzzleIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const puzzle = PUZZLES[puzzleIndex % PUZZLES.length];

  useEffect(() => {
    posthog.capture("motorprint_puzzle_shown", {
      puzzle_index: puzzleIndex,
    });

    // Focus the first interactive element
    const firstButton = dialogRef.current?.querySelector("button");
    firstButton?.focus();

    // Lock body scroll
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = "";
    };
  }, [puzzleIndex]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Don't allow closing by Escape - must solve or bypass
        e.preventDefault();
      }

      // Basic focus trap
      if (e.key === "Tab" && dialogRef.current) {
        const focusableElements = dialogRef.current.querySelectorAll(
          'button:not([disabled]), [role="radio"]'
        );
        const firstElement = focusableElements[0] as HTMLElement;
        const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

        if (e.shiftKey && document.activeElement === firstElement) {
          e.preventDefault();
          lastElement?.focus();
        } else if (!e.shiftKey && document.activeElement === lastElement) {
          e.preventDefault();
          firstElement?.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setError(false);
  };

  const handleSubmit = () => {
    const selected = puzzle.find((opt) => opt.id === selectedId);
    
    if (!selected) return;

    const newAttempts = attempts + 1;
    setAttempts(newAttempts);

    if (selected.isCorrect) {
      posthog.capture("motorprint_puzzle_solved", {
        puzzle_index: puzzleIndex,
        attempts: newAttempts,
      });
      onSolved();
    } else {
      setError(true);
      posthog.capture("motorprint_puzzle_failed", {
        puzzle_index: puzzleIndex,
        attempts: newAttempts,
        selected: selected.id,
      });
      onFailed?.();
      
      // Allow bypass after 3 failed attempts
      if (newAttempts >= 3) {
        setTimeout(() => {
          posthog.capture("motorprint_puzzle_bypassed", {
            puzzle_index: puzzleIndex,
            attempts: newAttempts,
          });
          onSolved();
        }, 1000);
      }
    }
  };

  const handleNewPuzzle = () => {
    setPuzzleIndex((prev) => prev + 1);
    setSelectedId(null);
    setError(false);
    setAttempts(0);
  };

  return (
    <>
      <div className="mp-puzzle-backdrop" aria-hidden="true" />
      <div
        ref={dialogRef}
        className="mp-puzzle-modal"
        role="dialog"
        aria-labelledby="mp-puzzle-title"
        aria-modal="true"
      >
        <div className="mp-puzzle-content">
          <h3 id="mp-puzzle-title" className="mp-puzzle-title">
            quick one before you join
          </h3>
          <p className="mp-puzzle-lead">
            prove you&apos;re a fun human, not a sad script.
          </p>
          
          <div className="mp-puzzle-question">
            <p>which one doesn&apos;t belong?</p>
          </div>

          <div
            className="mp-puzzle-options"
            role="radiogroup"
            aria-labelledby="mp-puzzle-title"
          >
            {puzzle.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selectedId === option.id}
                className={`mp-puzzle-option ${
                  selectedId === option.id ? "mp-puzzle-option-selected" : ""
                } ${error && selectedId === option.id ? "mp-puzzle-option-error" : ""}`}
                onClick={() => handleSelect(option.id)}
              >
                <span className="mp-puzzle-emoji" aria-hidden="true">
                  {option.emoji}
                </span>
                <span className="mp-puzzle-label">{option.label}</span>
              </button>
            ))}
          </div>

          {error && (
            <p className="mp-puzzle-error" role="alert">
              nope, try again! {attempts >= 3 ? "or we'll let you in anyway..." : ""}
            </p>
          )}

          <div className="mp-puzzle-actions">
            <button
              type="button"
              className="mp-puzzle-btn mp-puzzle-btn-primary"
              onClick={handleSubmit}
              disabled={!selectedId}
            >
              that one
            </button>
            <button
              type="button"
              className="mp-puzzle-btn mp-puzzle-btn-ghost"
              onClick={handleNewPuzzle}
            >
              new puzzle
            </button>
          </div>

          <p className="mp-puzzle-hint">
            keyboard tip: use tab and space or enter
          </p>
        </div>
      </div>
    </>
  );
}
