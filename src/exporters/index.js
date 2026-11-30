import json from './json.js';
import ndjson from './ndjson.js';
import csv from './csv.js';
import tsv from './tsv.js';
import sql from './sql.js';
import xml from './xml.js';
import yaml from './yaml.js';
import markdown from './markdown.js';
import xlsx from './xlsx.js';
import js from './js.js';
import parquet from './parquet.js';

export const exporters = [json, csv, ndjson, tsv, sql, xml, yaml, markdown, xlsx, parquet, js];

export const exporterById = (id) => exporters.find((e) => e.id === id) || exporters[0];
