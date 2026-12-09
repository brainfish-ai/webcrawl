'use client';

import { useState } from 'react';
import { Card } from './Card';
import { Calculator } from 'lucide-react';

interface ROIPanelProps {
  workflow: {
    manual: {
      title: string;
      steps: string[];
    };
    automated: {
      title: string;
      capabilities: string[];
    };
    impact: {
      title: string;
      benefits: string[];
    };
  };
  calculator: {
    defaultHoursPerWeek: number;
    defaultHourlyRate: number;
    timeSavingsDescription: string;
  };
}

export function ROIPanel({ workflow, calculator }: ROIPanelProps) {
  const [hoursPerWeek, setHoursPerWeek] = useState(calculator.defaultHoursPerWeek);
  const [hourlyRate, setHourlyRate] = useState(calculator.defaultHourlyRate);
  const [timeSavedPercent, setTimeSavedPercent] = useState(0);

  const weeklyTimeSaved = (hoursPerWeek * timeSavedPercent) / 100;
  const weeklyCostSaved = weeklyTimeSaved * hourlyRate;
  const monthlyCostSaved = weeklyCostSaved * 4;
  const yearlyCostSaved = monthlyCostSaved * 12;

  return (
    <Card className="mb-8">
      <div className="flex items-center gap-2 mb-6">
        <Calculator className="w-5 h-5 text-lime" />
        <h2 className="text-2xl font-semibold">ROI & Business Impact</h2>
      </div>

      <div className="grid md:grid-cols-3 gap-6 mb-8">
        <div>
          <h3 className="font-semibold text-lime mb-3">{workflow.manual.title}</h3>
          <ul className="space-y-2 text-sm text-gray-400">
            {workflow.manual.steps.map((step, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-gray-600 mt-0.5">•</span>
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="font-semibold text-lime mb-3">{workflow.automated.title}</h3>
          <ul className="space-y-2 text-sm text-gray-400">
            {workflow.automated.capabilities.map((capability, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-lime mt-0.5">✓</span>
                <span>{capability}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="font-semibold text-lime mb-3">{workflow.impact.title}</h3>
          <ul className="space-y-2 text-sm text-gray-400">
            {workflow.impact.benefits.map((benefit, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-lime mt-0.5">→</span>
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-border pt-6">
        <h3 className="font-semibold mb-4">Estimate your savings</h3>
        <p className="text-sm text-gray-400 mb-4">{calculator.timeSavingsDescription}</p>
        
        <div className="grid md:grid-cols-3 gap-4 mb-6">
          <div>
            <label className="block text-sm font-medium mb-2">
              Hours per week on this workflow
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={hoursPerWeek || ''}
              onChange={(e) => setHoursPerWeek(e.target.value === '' ? 0 : Number(e.target.value))}
              className="w-full px-4 py-2 bg-bg border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-lime"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">
              Expected time saved (%)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              step="5"
              value={timeSavedPercent || ''}
              onChange={(e) => setTimeSavedPercent(e.target.value === '' ? 0 : Number(e.target.value))}
              className="w-full px-4 py-2 bg-bg border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-lime"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">
              Hourly cost (salary + overhead)
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">$</span>
              <input
                type="number"
                min="0"
                step="1"
                value={hourlyRate || ''}
                onChange={(e) => setHourlyRate(e.target.value === '' ? 0 : Number(e.target.value))}
                className="w-full pl-8 pr-4 py-2 bg-bg border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-lime"
              />
            </div>
          </div>
        </div>

        {weeklyTimeSaved > 0 && (
          <div className="grid grid-cols-3 gap-4 p-4 bg-lime/10 border border-lime/20 rounded-lg">
            <div>
              <div className="text-2xl font-bold text-lime">
                {weeklyTimeSaved.toFixed(1)}h
              </div>
              <div className="text-sm text-gray-400">per week estimated</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-lime">
                ${monthlyCostSaved.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </div>
              <div className="text-sm text-gray-400">per month estimated</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-lime">
                ${yearlyCostSaved.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </div>
              <div className="text-sm text-gray-400">per year estimated</div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
