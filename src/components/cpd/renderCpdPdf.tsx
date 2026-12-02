'use client';

import React from 'react';
import { pdf } from '@react-pdf/renderer';
import { CpdPdfDocument } from '@/components/CpdPdfDocument';
import type { CPDEntry } from '@/lib/store/types';

/**
 * Lives in its own module so the PDF library is downloaded on the first export,
 * not with the learning log page.
 */
export const renderCpdPdf = (entry: CPDEntry): Promise<Blob> =>
  pdf(<CpdPdfDocument entry={entry} />).toBlob();
