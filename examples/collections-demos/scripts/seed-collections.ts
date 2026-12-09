#!/usr/bin/env tsx
/**
 * Seed demo collections for Webcrawl Collections demos
 * 
 * Creates collections with single sources (multi-source collections currently 
 * only search the last source). Prints collection IDs for use in environment variables.
 * 
 * Usage:
 *   WEBCRAWL_API_KEY=wc_live_... npm run seed
 */

const BASE_URL = process.env.WEBCRAWL_API_URL || 'https://webcrawl.app';

interface Collection {
  name: string;
  description: string;
  source: {
    type: string;
    url: string;
    include?: string[];
  };
  envVar: string;
}

const collections: Collection[] = [
  {
    name: 'Demo: Competitor Pricing',
    description: 'Competitor pricing pages for research demo',
    source: {
      type: 'website',
      url: 'https://vercel.com/pricing',
    },
    envVar: 'COMPETITOR_COLLECTION_ID',
  },
  {
    name: 'Demo: Regulator Guidance',
    description: 'Privacy regulator guidance for compliance demo',
    source: {
      type: 'website',
      url: 'https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/lawful-basis/',
    },
    envVar: 'COMPLIANCE_COLLECTION_ID',
  },
  {
    name: 'Demo: Vendor Trust Center',
    description: 'Vendor security pages for due diligence demo',
    source: {
      type: 'website',
      url: 'https://www.atlassian.com/trust',
    },
    envVar: 'VENDOR_COLLECTION_ID',
  },
];

async function createCollection(coll: Collection, apiKey: string) {
  console.log(`\nCreating collection: ${coll.name}...`);
  
  // Create collection
  const createRes = await fetch(`${BASE_URL}/v1/collections`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: coll.name,
      description: coll.description,
    }),
  });

  if (!createRes.ok) {
    const error = await createRes.json();
    throw new Error(`Failed to create collection: ${error.error || createRes.statusText}`);
  }

  const { collection } = await createRes.json();
  console.log(`  Created: ${collection.id}`);

  // Add source
  console.log(`  Adding source: ${coll.source.url}...`);
  const sourceRes = await fetch(`${BASE_URL}/v1/collections/${collection.id}/sources`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(coll.source),
  });

  if (!sourceRes.ok) {
    const error = await sourceRes.json();
    throw new Error(`Failed to add source: ${error.error || sourceRes.statusText}`);
  }

  const { estimated_credits } = await sourceRes.json();
  console.log(`  Source added (estimated: ${estimated_credits} credits)`);

  // Poll for indexing
  console.log(`  Waiting for indexing...`);
  let attempts = 0;
  const maxAttempts = 60; // 2 minutes
  
  while (attempts < maxAttempts) {
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const statusRes = await fetch(`${BASE_URL}/v1/collections/${collection.id}/status`, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
      },
    });

    if (statusRes.ok) {
      const { status } = await statusRes.json();
      if (status.current_build_id) {
        console.log(`  ✓ Indexed: ${status.document_count} documents`);
        return { id: collection.id, envVar: coll.envVar, name: coll.name };
      }
    }
    
    attempts++;
  }

  console.log(`  ⚠ Indexing incomplete after ${maxAttempts * 2}s, but collection is created`);
  return { id: collection.id, envVar: coll.envVar, name: coll.name };
}

async function main() {
  const apiKey = process.env.WEBCRAWL_API_KEY;
  
  if (!apiKey) {
    console.error('Error: WEBCRAWL_API_KEY environment variable is required');
    console.error('Get your API key at https://webcrawl.app');
    process.exit(1);
  }

  console.log('Seeding Webcrawl Collections demos...\n');
  console.log(`API URL: ${BASE_URL}`);

  const results = [];
  
  for (const coll of collections) {
    try {
      const result = await createCollection(coll, apiKey);
      results.push(result);
    } catch (error) {
      console.error(`\n✗ Failed to create ${coll.name}:`, error);
      process.exit(1);
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('All collections created! Add these to your .env:\n');
  
  for (const result of results) {
    console.log(`${result.envVar}=${result.id}`);
  }
  
  console.log('\n' + '='.repeat(60));
  console.log('\nNote: Collections index one source each due to current API limitations.');
  console.log('Multi-source collections only search the most recently indexed source.');
}

main().catch(console.error);
