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
import ts from './ts.js';
import py from './py.js';
import dbunit from './dbunit.js';
import openapi from './openapi.js';
import html from './html.js';
import csvEs from './csv-es.js';
import sqlDdl from './sql-ddl.js';
import php from './php.js';
import rb from './rb.js';

export const exporters = [json, csv, csvEs, ndjson, tsv, sql, sqlDdl, xml, yaml, markdown, html, js, ts, py, php, rb, dbunit, openapi, xlsx, parquet];

export const exporterById = (id) => exporters.find((e) => e.id === id) || exporters[0];
