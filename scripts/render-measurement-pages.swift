// macOS PDFKit reference-page rasterizer; page numbers are one-based.
import Foundation
import PDFKit
import AppKit

let args = CommandLine.arguments
guard args.count >= 4, let document = PDFDocument(url: URL(fileURLWithPath: args[1])) else {
    fatalError("Usage: swift scripts/render-measurement-pages.swift input.pdf output-directory page...")
}
let directory = URL(fileURLWithPath: args[2], isDirectory: true)
try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
for number in args.dropFirst(3).compactMap(Int.init) {
    guard let page = document.page(at: number - 1) else { continue }
    let bounds = page.bounds(for: .mediaBox)
    let size = NSSize(width: 1400, height: 1400 * bounds.height / bounds.width)
    let image = page.thumbnail(of: size, for: .mediaBox)
    guard let data = image.tiffRepresentation,
          let bitmap = NSBitmapImageRep(data: data),
          let png = bitmap.representation(using: .png, properties: [:]) else { continue }
    try png.write(to: directory.appendingPathComponent("page-\(number).png"))
}
